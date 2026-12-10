import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/server/session";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { AgreementDetail } from "./detail";

async function AgreementContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  if (!hasSupabaseConfig() || !process.env.SUPABASE_SERVICE_ROLE_KEY) redirect("/login?error=setup");
  const session = await getVerifiedSession();
  if (!session) redirect("/login?next=%2Fdashboard");
  const { id } = await params;
  return <AgreementDetail agreementId={id} userId={session.userId}/>;
}

export default function AgreementPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<main className="auth-shell"><div className="auth-card">Memuat perjanjian…</div></main>}><AgreementContent params={params}/></Suspense>;
}
