import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVerifiedSession } from "@/lib/server/session";
import { isAllowedOrigin, readJson, hasExactKeys } from "@/lib/server/request";
import { issueActionChallenge, actionRequestHash } from "@/lib/server/challenges";
import { matchesRegistrySnapshot, validateAgreementPayload } from "@/lib/server/agreement";
import { hasSupabaseConfig } from "@/lib/supabase/config";

const noStore = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  if (!hasSupabaseConfig() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "setup_required" }, { status: 503, headers: noStore });
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: "origin_denied" }, { status: 403, headers: noStore });
  const session = await getVerifiedSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: noStore });
  try {
    const body = await readJson(request, 65536);
    if (!hasExactKeys(body, ["payload", "invitationTokenHash"]) || typeof body.invitationTokenHash !== "string" || !/^[a-f0-9]{64}$/.test(body.invitationTokenHash)) throw new Error("invalid_request");
    const validated = await validateAgreementPayload(body.payload);
    if (validated.payload.header.owner.userId !== session.userId) throw new Error("owner_mismatch");
    const admin = createAdminClient();
    const userIds = [validated.payload.header.owner.userId, validated.payload.header.borrower.userId];
    const { data: keys, error } = await admin.from("key_sets")
      .select("user_id, signing_kid, encryption_kid, signing_public_jwk, encryption_public_jwk")
      .in("user_id", userIds).is("revoked_at", null);
    if (error || !keys || !await matchesRegistrySnapshot(validated.payload, keys)) throw new Error("key_snapshot_untrusted");
    const ownerKey = keys.find((key) => key.user_id === session.userId);
    if (!ownerKey) throw new Error("owner_key_missing");
    const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? request.headers.get("origin")!).origin;
    const requestHash = await actionRequestHash({ payload: body.payload, invitationTokenHash: body.invitationTokenHash });
    const challenge = await issueActionChallenge(admin, session, ownerKey.signing_kid, "freeze_agreement", requestHash, origin);
    return NextResponse.json({ challenge }, { headers: noStore });
  } catch (error) {
    if (error instanceof Error && error.message === "challenge_rate_limited") return NextResponse.json({ error: "try_later" }, { status: 429, headers: noStore });
    return NextResponse.json({ error: "agreement_freeze_challenge_failed" }, { status: 400, headers: noStore });
  }
}
