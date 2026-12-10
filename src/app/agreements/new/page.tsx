import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/server/session";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { NewAgreementForm } from "./form";

async function NewAgreementContent({ searchParams }: { searchParams: Promise<{ accountCode?: string }> }) {
  await connection();
  if (!hasSupabaseConfig() || !process.env.SUPABASE_SERVICE_ROLE_KEY) redirect("/login?error=setup");
  const session = await getVerifiedSession();
  if (!session) redirect("/login?next=%2Fagreements%2Fnew");
  const query = await searchParams;
  return <NewAgreementForm userId={session.userId} initialAccountCode={query.accountCode ?? ""}/>;
}

export default function NewAgreementPage({ searchParams }: { searchParams: Promise<{ accountCode?: string }> }) {
  return <Suspense fallback={<main className="auth-shell"><div className="auth-card">Memuat editor…</div></main>}><NewAgreementContent searchParams={searchParams}/></Suspense>;
}
