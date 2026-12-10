import { NextResponse, type NextRequest } from "next/server";
import { bytes } from "@/lib/crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVerifiedSession } from "@/lib/server/session";
import { issueActionChallenge, actionRequestHash } from "@/lib/server/challenges";
import { databaseSignatureToB64, isValidSignature, matchesRegistrySnapshot, validateAgreementPayload } from "@/lib/server/agreement";
import { hasExactKeys, isAllowedOrigin, readJson } from "@/lib/server/request";
import { verifyP256Signature } from "@/lib/server/keys";
import { hasSupabaseConfig } from "@/lib/supabase/config";

const noStore = { "Cache-Control": "no-store" };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!hasSupabaseConfig() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "setup_required" }, { status: 503, headers: noStore });
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: "origin_denied" }, { status: 403, headers: noStore });
  const session = await getVerifiedSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: noStore });
  const { id } = await context.params;
  if (!uuid.test(id)) return NextResponse.json({ error: "agreement_not_found" }, { status: 404, headers: noStore });
  try {
    const body = await readJson(request, 2048);
    if (!hasExactKeys(body, ["agreementSignature"]) || !isValidSignature(body.agreementSignature)) throw new Error("invalid_signature");
    const admin = createAdminClient();
    const { data: agreement, error: agreementError } = await admin.from("agreements")
      .select("id, owner_id, borrower_id, state").eq("id", id).maybeSingle();
    if (agreementError || !agreement || agreement.borrower_id !== session.userId) throw new Error("agreement_not_found");
    if (agreement.state !== "awaiting_borrower") return NextResponse.json({ error: "agreement_not_ready" }, { status: 409, headers: noStore });
    const { data: invite, error: inviteError } = await admin.from("invitations").select("id")
      .eq("agreement_id", id).eq("target_user_id", session.userId).not("consumed_at", "is", null).limit(1).maybeSingle();
    if (inviteError || !invite) throw new Error("invitation_not_consumed");

    const [{ data: version, error: versionError }, { data: signatures, error: signaturesError }, { data: keyRows, error: keyError }] = await Promise.all([
      admin.from("agreement_versions").select("canonical_payload, payload_hash").eq("agreement_id", id).eq("version", 1).maybeSingle(),
      admin.from("signatures").select("role, user_id, signing_kid, signature").eq("agreement_id", id).eq("version", 1),
      admin.from("key_sets").select("user_id, signing_kid, encryption_kid, signing_public_jwk, encryption_public_jwk")
        .in("user_id", [agreement.owner_id, agreement.borrower_id]).is("revoked_at", null),
    ]);
    if (versionError || signaturesError || keyError || !version || !signatures || !keyRows) throw new Error("agreement_unavailable");
    const validated = await validateAgreementPayload(JSON.parse(version.canonical_payload) as unknown);
    if (validated.payload.header.agreementId !== id || validated.payloadHash !== version.payload_hash ||
        !await matchesRegistrySnapshot(validated.payload, keyRows)) throw new Error("agreement_integrity_invalid");
    const ownerSignature = signatures.find((item) => item.role === "owner");
    if (!ownerSignature || ownerSignature.user_id !== agreement.owner_id || ownerSignature.signing_kid !== validated.payload.header.owner.signingKid) throw new Error("owner_signature_missing");
    const ownerSignatureB64 = databaseSignatureToB64(ownerSignature.signature);
    if (!await verifyP256Signature(validated.payload.header.owner.signingPublicJwk, ownerSignatureB64, bytes(validated.payload))) throw new Error("owner_signature_invalid");
    const borrowerKey = keyRows.find((row) => row.user_id === session.userId);
    if (!borrowerKey || borrowerKey.signing_kid !== validated.payload.header.borrower.signingKid ||
        !await verifyP256Signature(validated.payload.header.borrower.signingPublicJwk, body.agreementSignature, bytes(validated.payload))) throw new Error("borrower_signature_invalid");

    const actionBody = { agreementId: id, version: 1, role: "borrower", payloadHash: validated.payloadHash, agreementSignature: body.agreementSignature };
    const requestHash = await actionRequestHash(actionBody);
    const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? request.headers.get("origin")!).origin;
    const challenge = await issueActionChallenge(admin, session, borrowerKey.signing_kid, "sign_agreement", requestHash, origin);
    return NextResponse.json({ challenge }, { headers: noStore });
  } catch (error) {
    if (error instanceof Error && error.message === "challenge_rate_limited") return NextResponse.json({ error: "try_later" }, { status: 429, headers: noStore });
    return NextResponse.json({ error: "signature_challenge_failed" }, { status: 400, headers: noStore });
  }
}
