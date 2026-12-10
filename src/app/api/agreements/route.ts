import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getVerifiedSession } from "@/lib/server/session";
import { hasSupabaseConfig } from "@/lib/supabase/config";

const noStore = { "Cache-Control": "no-store" };

export async function GET() {
  if (!hasSupabaseConfig() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ error: "setup_required" }, { status: 503, headers: noStore });
  const session = await getVerifiedSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: noStore });
  const { data, error } = await createAdminClient().from("agreements")
    .select("id, owner_id, borrower_id, state, created_at, updated_at")
    .or(`owner_id.eq.${session.userId},borrower_id.eq.${session.userId}`)
    .order("created_at", { ascending: false }).limit(100);
  if (error) return NextResponse.json({ error: "agreement_list_unavailable" }, { status: 503, headers: noStore });
  return NextResponse.json({ agreements: (data ?? []).map((row) => ({
    id: row.id,
    role: row.owner_id === session.userId ? "owner" : "borrower",
    state: row.state,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  })) }, { headers: noStore });
}
