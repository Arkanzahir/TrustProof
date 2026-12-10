import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: ["/login", "/register", "/auth/:path*", "/onboarding/:path*", "/api/:path*", "/dashboard/:path*", "/settings/:path*", "/agreements/:path*", "/invite", "/invite/:path*"],
};
