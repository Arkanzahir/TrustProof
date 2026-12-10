import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseConfig, getSupabaseServiceKey } from "./config";

export function createAdminClient() {
  const { url } = getSupabaseConfig();
  return createClient(url, getSupabaseServiceKey(), {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}
