import "server-only";
import { createClient } from "@/lib/supabase/server";
import { bytes, digest } from "@/lib/crypto";

type Claims = { sub?: unknown; session_id?: unknown; role?: unknown; is_anonymous?: unknown };

export async function getVerifiedSession() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims as Claims | undefined;
  if (error || claims?.role !== "authenticated" || claims.is_anonymous === true || typeof claims.sub !== "string" || typeof claims.session_id !== "string") return null;
  return { userId: claims.sub, sessionId: claims.session_id, sessionBinding: await digest(bytes({ sessionId: claims.session_id })) };
}
