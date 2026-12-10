import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getVerifiedSession } from "@/lib/server/session";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { Dashboard } from "./workspace";

async function DashboardContent() {
  await connection();
  if (!hasSupabaseConfig() || !process.env.SUPABASE_SERVICE_ROLE_KEY) redirect("/login?error=setup");
  const session = await getVerifiedSession();
  if (!session) redirect("/login?next=%2Fdashboard");
  return <Dashboard />;
}

export default function DashboardPage() {
  return <Suspense fallback={<main className="auth-shell"><div className="auth-card">Memuat ruang kerja…</div></main>}><DashboardContent/></Suspense>;
}
