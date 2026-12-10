import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { KeyOnboarding } from "./key-onboarding";
import { getVerifiedSession } from "@/lib/server/session";
import { hasSupabaseConfig } from "@/lib/supabase/config";

async function PageContent({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  await connection();
  if (!hasSupabaseConfig() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return <main className="auth-shell"><section className="auth-card"><div className="eyebrow">SUPABASE SETUP</div><h1>Project belum siap</h1><p className="auth-intro">Isi URL, Publishable key, dan server key di `.env.local`, lalu mulai ulang server.</p></section></main>;
  const session = await getVerifiedSession();
  if (!session) redirect("/login");
  const query = await searchParams;
  const returnTo = query.next === "/invite" ? "/invite" : "/dashboard";
  return <KeyOnboarding userId={session.userId} displayName="Pengguna TrustProof" returnTo={returnTo}/>;
}

export default function KeyOnboardingPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return <Suspense fallback={<main className="auth-shell"><div className="auth-card">Memuat…</div></main>}><PageContent searchParams={searchParams}/></Suspense>;
}
