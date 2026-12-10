import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVerifiedSession } from "@/lib/server/session";
import { hasSupabaseConfig } from "@/lib/supabase/config";

export async function GET() {
  if (!hasSupabaseConfig() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "setup_required" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const session = await getVerifiedSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const { data, error } = await createAdminClient().from("key_sets")
    .select("id, signing_kid, encryption_kid, created_at")
    .eq("user_id", session.userId).is("revoked_at", null).maybeSingle();
  if (error) return NextResponse.json({ error: "key_status_unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  if (!data) return NextResponse.json({ registered: false }, { headers: { "Cache-Control": "no-store" } });
  return NextResponse.json({ registered: true, keySetId: data.id, signingKid: data.signing_kid, encryptionKid: data.encryption_kid, createdAt: data.created_at }, { headers: { "Cache-Control": "no-store" } });
}
