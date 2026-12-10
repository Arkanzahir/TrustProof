import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVerifiedSession } from "@/lib/server/session";
import { hasExactKeys, isAllowedOrigin, readJson } from "@/lib/server/request";
import { thumbprint, validatePublicKey } from "@/lib/server/keys";
import { hasSupabaseConfig } from "@/lib/supabase/config";

const noStore = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  if (!hasSupabaseConfig() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "setup_required" }, { status: 503, headers: noStore });
  }
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: "origin_denied" }, { status: 403, headers: noStore });
  const session = await getVerifiedSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: noStore });

  try {
    const body = await readJson(request, 1024);
    if (!hasExactKeys(body, ["accountCode"]) || typeof body.accountCode !== "string" || !/^[a-f0-9]{32}$/.test(body.accountCode)) {
      throw new Error("invalid_request");
    }
    const admin = createAdminClient();
    const { data: profile, error: profileError } = await admin.from("profiles")
      .select("user_id, display_name, public_account_code")
      .eq("public_account_code", body.accountCode).maybeSingle();
    if (profileError) throw new Error("lookup_unavailable");
    if (!profile || profile.user_id === session.userId) return NextResponse.json({ error: "participant_not_found" }, { status: 404, headers: noStore });

    const { data: keySet, error: keyError } = await admin.from("key_sets")
      .select("signing_kid, encryption_kid, signing_public_jwk, encryption_public_jwk, created_at")
      .eq("user_id", profile.user_id).is("revoked_at", null).maybeSingle();
    if (keyError) throw new Error("lookup_unavailable");
    if (!keySet) return NextResponse.json({ error: "participant_keys_unavailable" }, { status: 404, headers: noStore });

    const signingPublicJwk = await validatePublicKey(keySet.signing_public_jwk, "signing");
    const encryptionPublicJwk = await validatePublicKey(keySet.encryption_public_jwk, "encryption");
    if (await thumbprint(signingPublicJwk) !== keySet.signing_kid || await thumbprint(encryptionPublicJwk) !== keySet.encryption_kid) {
      throw new Error("registered_key_mismatch");
    }
    return NextResponse.json({ participant: {
      userId: profile.user_id,
      displayName: profile.display_name,
      accountCode: profile.public_account_code,
      signingKid: keySet.signing_kid,
      encryptionKid: keySet.encryption_kid,
      signingPublicJwk,
      encryptionPublicJwk,
      keyRegisteredAt: keySet.created_at,
    } }, { headers: noStore });
  } catch (error) {
    if (error instanceof Error && error.message === "invalid_request") {
      return NextResponse.json({ error: "invalid_request" }, { status: 400, headers: noStore });
    }
    return NextResponse.json({ error: "participant_lookup_failed" }, { status: 503, headers: noStore });
  }
}
