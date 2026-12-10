import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVerifiedSession } from "@/lib/server/session";
import { hasSupabaseConfig } from "@/lib/supabase/config";

const noStore = { "Cache-Control": "no-store" };

export async function GET() {
  if (!hasSupabaseConfig() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "setup_required" }, { status: 503, headers: noStore });
  }
  const session = await getVerifiedSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: noStore });

  const admin = createAdminClient();
  const [{ data: profile, error: profileError }, { data: keySet, error: keyError }] = await Promise.all([
    admin.from("profiles").select("display_name, public_account_code").eq("user_id", session.userId).maybeSingle(),
    admin.from("key_sets").select("signing_kid, encryption_kid, created_at").eq("user_id", session.userId).is("revoked_at", null).maybeSingle(),
  ]);
  if (profileError || keyError || !profile) return NextResponse.json({ error: "profile_unavailable" }, { status: 503, headers: noStore });
  return NextResponse.json({
    displayName: profile.display_name,
    accountCode: profile.public_account_code,
    keysRegistered: Boolean(keySet),
    keySet: keySet ? { signingKid: keySet.signing_kid, encryptionKid: keySet.encryption_kid, createdAt: keySet.created_at } : null,
  }, { headers: noStore });
}
