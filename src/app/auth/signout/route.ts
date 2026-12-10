import { NextResponse, type NextRequest } from "next/server";
import { isAllowedOrigin } from "@/lib/server/request";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  if (!isAllowedOrigin(request)) return NextResponse.json({ error: "origin_denied" }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Redirect to login even if the session has already expired.
  }
  return NextResponse.redirect(new URL("/login", request.url), { status: 303 });
}
