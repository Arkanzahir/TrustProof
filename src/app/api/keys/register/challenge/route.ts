import { NextResponse, type NextRequest } from "next/server";
import { randomUUID, randomBytes } from "node:crypto";
import { bytes, digest, toB64 } from "@/lib/crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVerifiedSession } from "@/lib/server/session";
import { hasExactKeys, isAllowedOrigin, readJson } from "@/lib/server/request";
import { thumbprint, validatePublicKey } from "@/lib/server/keys";
import { hasSupabaseConfig } from "@/lib/supabase/config";

export async function POST(request: NextRequest) {
  if (!hasSupabaseConfig() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "setup_required" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: "origin_denied" }, { status: 403, headers: { "Cache-Control": "no-store" } });
  const session = await getVerifiedSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });

  try {
    const body = await readJson(request);
    if (!hasExactKeys(body, ["signingPublicJwk", "encryptionPublicJwk"])) throw new Error("invalid_request");
    const signingPublicJwk = await validatePublicKey(body.signingPublicJwk, "signing");
    const encryptionPublicJwk = await validatePublicKey(body.encryptionPublicJwk, "encryption");
    const signingKid = await thumbprint(signingPublicJwk);
    const encryptionKid = await thumbprint(encryptionPublicJwk);
    if (signingKid === encryptionKid) throw new Error("key_separation_required");
    const candidate = { encryptionPublicJwk, encryptionKid, signingPublicJwk, signingKid };
    const requestHash = await digest(bytes(candidate));

    const admin = createAdminClient();
    const { data: existing, error: existingError } = await admin.from("key_sets").select("id").eq("user_id", session.userId).is("revoked_at", null).maybeSingle();
    if (existingError) throw new Error("registration_unavailable");
    if (existing) return NextResponse.json({ error: "key_already_registered" }, { status: 409, headers: { "Cache-Control": "no-store" } });

    const { data: pending, error: pendingError } = await admin.from("auth_challenges").select("id, challenge_message, request_hash, session_binding").eq("user_id", session.userId).eq("action", "register_key_set").is("consumed_at", null).gt("expires_at", new Date().toISOString()).limit(1);
    if (pendingError) throw new Error("registration_unavailable");
    if (pending?.length) {
      const existing = pending[0];
      if (existing.request_hash === requestHash && existing.session_binding === session.sessionBinding) return NextResponse.json({ challenge: existing.challenge_message }, { headers: { "Cache-Control": "no-store" } });
      return NextResponse.json({ error: "challenge_pending" }, { status: 409, headers: { "Cache-Control": "no-store" } });
    }

    const challengeId = randomUUID();
    const issuedAt = new Date();
    const expiresAt = new Date(issuedAt.getTime() + 120_000);
    const challenge = {
      schema: "trustproof.auth-challenge.v1",
      purpose: "TrustProof/action-auth",
      origin: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? request.headers.get("origin")!).origin,
      challengeId,
      nonce: toB64(randomBytes(32)),
      userId: session.userId,
      sessionBinding: session.sessionBinding,
      signingKid,
      encryptionKid,
      signingPublicJwk,
      encryptionPublicJwk,
      action: "register_key_set",
      requestHash,
      issuedAt: issuedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
    };

    const { error } = await admin.from("auth_challenges").insert({
      id: challengeId,
      user_id: session.userId,
      session_binding: session.sessionBinding,
      signing_kid: signingKid,
      action: "register_key_set",
      request_hash: requestHash,
      challenge_message: challenge,
      expires_at: expiresAt.toISOString(),
    });
    if (error) throw new Error("registration_unavailable");
    return NextResponse.json({ challenge }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "invalid_key_registration_request" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
}
