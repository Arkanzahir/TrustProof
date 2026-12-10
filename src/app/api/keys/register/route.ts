import { NextResponse, type NextRequest } from "next/server";
import { bytes, digest, fromB64 } from "@/lib/crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVerifiedSession } from "@/lib/server/session";
import { hasExactKeys, isAllowedOrigin, readJson } from "@/lib/server/request";
import { thumbprint, validatePublicKey, verifyP256Signature } from "@/lib/server/keys";
import { hasSupabaseConfig } from "@/lib/supabase/config";

export async function POST(request: NextRequest) {
  if (!hasSupabaseConfig() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "setup_required" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: "origin_denied" }, { status: 403, headers: { "Cache-Control": "no-store" } });
  const session = await getVerifiedSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });

  try {
    const body = await readJson(request, 4096);
    if (!hasExactKeys(body, ["challengeId", "signature"]) || typeof body.challengeId !== "string" || typeof body.signature !== "string") throw new Error("invalid_request");
    const admin = createAdminClient();
    const { data: row, error: lookupError } = await admin.from("auth_challenges").select("challenge_message, request_hash, signing_kid, expires_at, consumed_at").eq("id", body.challengeId).eq("user_id", session.userId).eq("action", "register_key_set").maybeSingle();
    if (lookupError || !row || row.consumed_at || new Date(row.expires_at).getTime() <= Date.now()) throw new Error("challenge_invalid");

    const challenge = row.challenge_message as Record<string, unknown>;
    if (challenge.challengeId !== body.challengeId || challenge.userId !== session.userId || challenge.sessionBinding !== session.sessionBinding || challenge.action !== "register_key_set" || challenge.requestHash !== row.request_hash || challenge.signingKid !== row.signing_kid) throw new Error("challenge_context_invalid");
    if (challenge.origin !== request.headers.get("origin")) throw new Error("challenge_origin_invalid");
    const signingPublicJwk = await validatePublicKey(challenge.signingPublicJwk, "signing");
    const encryptionPublicJwk = await validatePublicKey(challenge.encryptionPublicJwk, "encryption");
    const signingKid = await thumbprint(signingPublicJwk);
    const encryptionKid = await thumbprint(encryptionPublicJwk);
    if (signingKid !== challenge.signingKid || encryptionKid !== challenge.encryptionKid || signingKid === encryptionKid) throw new Error("key_thumbprint_invalid");
    const candidate = { encryptionPublicJwk, encryptionKid, signingPublicJwk, signingKid };
    if (await digest(bytes(candidate)) !== row.request_hash) throw new Error("candidate_hash_invalid");
    fromB64(body.signature);
    if (!await verifyP256Signature(signingPublicJwk, body.signature, bytes(challenge))) throw new Error("proof_invalid");

    const { data: keySetId, error: registerError } = await admin.rpc("register_key_set_from_challenge", {
      p_challenge_id: body.challengeId,
      p_user_id: session.userId,
      p_session_binding: session.sessionBinding,
      p_request_hash: row.request_hash,
      p_signing_kid: signingKid,
      p_encryption_kid: encryptionKid,
      p_signing_public_jwk: signingPublicJwk,
      p_encryption_public_jwk: encryptionPublicJwk,
      p_registration_proof: { challengeId: body.challengeId, signature: body.signature },
    });
    if (registerError || typeof keySetId !== "string") throw new Error("registration_conflict");
    return NextResponse.json({ keySetId, signingKid, encryptionKid }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "key_registration_failed" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
}
