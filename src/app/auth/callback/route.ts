import { NextResponse, type NextRequest } from "next/server";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  if (!hasSupabaseConfig()) return NextResponse.redirect(new URL("/login?error=setup", request.url));
  const code = request.nextUrl.searchParams.get("code");
  const next = request.nextUrl.searchParams.get("next") ?? "/onboarding/keys";
  const safeNext = next === "/dashboard" || next === "/onboarding/keys" || next === "/invite" || next === "/agreements/new" ||
    /^\/agreements\/[0-9a-f-]{36}$/i.test(next)
    ? next : "/onboarding/keys";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNext, request.url));
  }

  return NextResponse.redirect(new URL("/login?error=callback", request.url));
}
