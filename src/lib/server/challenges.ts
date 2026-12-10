import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { bytes, toB64, digest } from "@/lib/crypto";
import type { getVerifiedSession } from "@/lib/server/session";
import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;
type Session = NonNullable<Awaited<ReturnType<typeof getVerifiedSession>>>;

export async function issueActionChallenge(
  admin: Admin,
  session: Session,
  signingKid: string,
  action: string,
  requestHash: string,
  origin: string,
) {
  const now = new Date();
  const { data: pending, error: pendingError } = await admin.from("auth_challenges")
    .select("id").eq("user_id", session.userId).eq("action", action)
    .is("consumed_at", null).gt("expires_at", now.toISOString()).limit(5);
  if (pendingError) throw new Error("challenge_store_unavailable");
  if ((pending?.length ?? 0) >= 5) throw new Error("challenge_rate_limited");

  const challengeId = randomUUID();
  const issuedAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + 120_000).toISOString();
  const challenge = {
    schema: "trustproof.auth-challenge.v1",
    purpose: "TrustProof/action-auth",
    origin,
    challengeId,
    nonce: toB64(randomBytes(32)),
    userId: session.userId,
    sessionBinding: session.sessionBinding,
    signingKid,
    action,
    requestHash,
    issuedAt,
    expiresAt,
  };
  const { error } = await admin.from("auth_challenges").insert({
    id: challengeId,
    user_id: session.userId,
    session_binding: session.sessionBinding,
    signing_kid: signingKid,
    action,
    request_hash: requestHash,
    challenge_message: challenge,
    expires_at: expiresAt,
  });
  if (error) throw new Error("challenge_store_unavailable");
  return challenge;
}

export async function actionRequestHash(body: unknown) {
  return digest(bytes(body));
}
