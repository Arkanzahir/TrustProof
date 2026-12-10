import { NextResponse, type NextRequest } from "next/server";
import { bytes, fromB64 } from "@/lib/crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVerifiedSession } from "@/lib/server/session";
import { actionRequestHash } from "@/lib/server/challenges";
import { databaseSignatureToB64, isValidSignature, validateAgreementPayload } from "@/lib/server/agreement";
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
    const body = await readJson(request, 4096);
    if (!hasExactKeys(body, ["challengeId", "challengeSignature", "agreementSignature"]) ||
        typeof body.challengeId !== "string" || !uuid.test(body.challengeId) || !isValidSignature(body.challengeSignature) || !isValidSignature(body.agreementSignature)) throw new Error("invalid_request");
    const admin = createAdminClient();
    const [{ data: agreement, error: agreementError }, { data: version, error: versionError }, { data: signatures, error: signaturesError }, { data: keyRows, error: keyError }, { data: challengeRow, error: challengeError }] = await Promise.all([
      admin.from("agreements").select("id, owner_id, borrower_id, state").eq("id", id).maybeSingle(),
      admin.from("agreement_versions").select("canonical_payload, payload_hash").eq("agreement_id", id).eq("version", 1).maybeSingle(),
      admin.from("signatures").select("role, user_id, signing_kid, signature").eq("agreement_id", id).eq("version", 1),
      admin.from("key_sets").select("user_id, signing_kid, encryption_kid, signing_public_jwk, encryption_public_jwk")
        .in("user_id", [session.userId]).is("revoked_at", null),
      admin.from("auth_challenges").select("challenge_message, request_hash, signing_kid, expires_at, consumed_at")
        .eq("id", body.challengeId).eq("user_id", session.userId).eq("action", "sign_agreement").maybeSingle(),
    ]);
    if (agreementError || versionError || signaturesError || keyError || challengeError || !agreement || !version || !signatures || !keyRows || !challengeRow ||
        agreement.borrower_id !== session.userId || agreement.state !== "awaiting_borrower" || challengeRow.consumed_at || new Date(challengeRow.expires_at).getTime() <= Date.now()) throw new Error("request_invalid");
    const validated = await validateAgreementPayload(JSON.parse(version.canonical_payload) as unknown);
    if (validated.payloadHash !== version.payload_hash || validated.payload.header.agreementId !== id) throw new Error("payload_invalid");
    const borrowerKey = keyRows[0];
    if (!borrowerKey || borrowerKey.signing_kid !== validated.payload.header.borrower.signingKid) throw new Error("borrower_key_invalid");
    const ownerSignature = signatures.find((item) => item.role === "owner");
    if (!ownerSignature || ownerSignature.user_id !== agreement.owner_id || ownerSignature.signing_kid !== validated.payload.header.owner.signingKid) throw new Error("owner_signature_missing");
    const ownerSignatureB64 = databaseSignatureToB64(ownerSignature.signature);
    if (!await verifyP256Signature(validated.payload.header.owner.signingPublicJwk, ownerSignatureB64, bytes(validated.payload)) ||
        !await verifyP256Signature(validated.payload.header.borrower.signingPublicJwk, body.agreementSignature, bytes(validated.payload))) throw new Error("agreement_signature_invalid");
    const actionBody = { agreementId: id, version: 1, role: "borrower", payloadHash: validated.payloadHash, agreementSignature: body.agreementSignature };
    const requestHash = await actionRequestHash(actionBody);
    const challenge = challengeRow.challenge_message as Record<string, unknown>;
    if (challengeRow.request_hash !== requestHash || challengeRow.signing_kid !== borrowerKey.signing_kid ||
        challenge.requestHash !== requestHash || challenge.challengeId !== body.challengeId || challenge.action !== "sign_agreement" ||
        challenge.userId !== session.userId || challenge.sessionBinding !== session.sessionBinding || challenge.origin !== request.headers.get("origin") ||
        !await verifyP256Signature(borrowerKey.signing_public_jwk, body.challengeSignature, bytes(challenge))) throw new Error("challenge_invalid");

    const { data: state, error } = await admin.rpc("sign_agreement_from_challenge", {
      p_challenge_id: body.challengeId,
      p_user_id: session.userId,
      p_session_binding: session.sessionBinding,
      p_request_hash: requestHash,
      p_signing_kid: borrowerKey.signing_kid,
      p_agreement_id: id,
      p_payload_hash: validated.payloadHash,
      p_signature_hex: Buffer.from(fromB64(body.agreementSignature)).toString("hex"),
    });
    if (error || state !== "completed") throw new Error("signature_transaction_failed");
    return NextResponse.json({ state, payloadHash: validated.payloadHash }, { headers: noStore });
  } catch {
    return NextResponse.json({ error: "agreement_signature_failed" }, { status: 400, headers: noStore });
  }
}
