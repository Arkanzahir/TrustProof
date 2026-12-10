import { Suspense } from "react";
import { AuthForm } from "@/app/auth/form";
import { hasSupabaseConfig } from "@/lib/supabase/config";

export default function RegisterPage() {
  return <Suspense fallback={<main className="auth-shell"><div className="auth-card">Memuat…</div></main>}><AuthForm mode="register" configured={hasSupabaseConfig()}/></Suspense>;
}
