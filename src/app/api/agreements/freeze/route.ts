import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { bytes, fromB64 } from "@/lib/crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVerifiedSession } from "@/lib/server/session";
import { actionRequestHash } from "@/lib/server/challenges";
import { hasExactKeys, isAllowedOrigin, readJson } from "@/lib/server/request";
import { isValidSignature, matchesRegistrySnapshot, validateAgreementPayload } from "@/lib/server/agreement";
import { verifyP256Signature } from "@/lib/server/keys";
import { hasSupabaseConfig } from "@/lib/supabase/config";

const noStore = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

export async function POST(request: NextRequest) {
  if (!hasSupabaseConfig() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "setup_required" }, { status: 503, headers: noStore });
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: "origin_denied" }, { status: 403, headers: noStore });
  const session = await getVerifiedSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: noStore });
  try {
    const body = await readJson(request, 65536);
    if (!hasExactKeys(body, ["challengeId", "challengeSignature", "agreementSignature", "payload", "invitationTokenHash", "invitationToken"]) ||
        typeof body.challengeId !== "string" || typeof body.challengeSignature !== "string" ||
        typeof body.agreementSignature !== "string" || typeof body.invitationTokenHash !== "string" ||
        !/^[a-f0-9]{64}$/.test(body.invitationTokenHash) || typeof body.invitationToken !== "string") throw new Error("invalid_request");
    const tokenBytes = fromB64(body.invitationToken);
    if (tokenBytes.byteLength !== 32 || createHash("sha256").update(tokenBytes).digest("hex") !== body.invitationTokenHash) throw new Error("invitation_token_invalid");
    const validated = await validateAgreementPayload(body.payload);
    if (validated.payload.header.owner.userId !== session.userId || !isValidSignature(body.agreementSignature)) throw new Error("invalid_owner_proof");

    const admin = createAdminClient();
    const { data: keyRows, error: keyError } = await admin.from("key_sets")
      .select("user_id, signing_kid, encryption_kid, signing_public_jwk, encryption_public_jwk")
      .in("user_id", [validated.payload.header.owner.userId, validated.payload.header.borrower.userId]).is("revoked_at", null);
    if (keyError || !keyRows || !await matchesRegistrySnapshot(validated.payload, keyRows)) throw new Error("key_snapshot_untrusted");
    const ownerKey = keyRows.find((key) => key.user_id === session.userId);
    if (!ownerKey || ownerKey.signing_kid !== validated.payload.header.owner.signingKid) throw new Error("owner_key_untrusted");
    if (!await verifyP256Signature(validated.payload.header.owner.signingPublicJwk, body.agreementSignature, bytes(body.payload))) throw new Error("owner_signature_invalid");

    const requestHash = await actionRequestHash({ payload: body.payload, invitationTokenHash: body.invitationTokenHash });
    const { data: challengeRow, error: challengeError } = await admin.from("auth_challenges")
      .select("challenge_message, request_hash, signing_kid, expires_at, consumed_at")
      .eq("id", body.challengeId).eq("user_id", session.userId).eq("action", "freeze_agreement").maybeSingle();
    if (challengeError || !challengeRow || challengeRow.consumed_at || new Date(challengeRow.expires_at).getTime() <= Date.now() ||
        challengeRow.request_hash !== requestHash || challengeRow.signing_kid !== ownerKey.signing_kid) throw new Error("challenge_invalid");
    const challenge = challengeRow.challenge_message as Record<string, unknown>;
    if (challenge.challengeId !== body.challengeId || challenge.userId !== session.userId || challenge.sessionBinding !== session.sessionBinding ||
        challenge.origin !== request.headers.get("origin") || challenge.requestHash !== requestHash || challenge.action !== "freeze_agreement" ||
        !await verifyP256Signature(ownerKey.signing_public_jwk, body.challengeSignature, bytes(challenge))) throw new Error("challenge_proof_invalid");

    const invitationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const { data: agreementId, error: freezeError } = await admin.rpc("freeze_agreement_from_challenge", {
      p_challenge_id: body.challengeId,
      p_user_id: session.userId,
      p_session_binding: session.sessionBinding,
      p_request_hash: requestHash,
      p_signing_kid: ownerKey.signing_kid,
      p_agreement_id: validated.payload.header.agreementId,
      p_borrower_id: validated.payload.header.borrower.userId,
      p_payload: body.payload,
      p_canonical_payload: validated.canonicalPayload,
      p_payload_hash: validated.payloadHash,
      p_token_hash_hex: body.invitationTokenHash,
      p_invitation_expires_at: invitationExpiresAt,
      p_owner_signature_hex: Buffer.from(fromB64(body.agreementSignature)).toString("hex"),
    });
    if (freezeError || agreementId !== validated.payload.header.agreementId) throw new Error("freeze_transaction_failed");
    const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? request.headers.get("origin")!).origin;
    return NextResponse.json({ agreementId, payloadHash: validated.payloadHash, invitationUrl: `${origin}/invite#${body.invitationToken}` }, { status: 201, headers: noStore });
  } catch {
    return NextResponse.json({ error: "agreement_freeze_failed" }, { status: 400, headers: noStore });
  }
}
