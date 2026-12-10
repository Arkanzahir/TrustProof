"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";

const TOKEN_KEY = "trustproof-pending-invitation-v1";

export function InviteAccept() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function openInvite() {
    setBusy(true); setError("");
    try {
      const token = window.location.hash.slice(1) || sessionStorage.getItem(TOKEN_KEY) || "";
      if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error("Link undangan tidak valid atau tidak membawa token.");
      sessionStorage.setItem(TOKEN_KEY, token);
      if (window.location.hash) history.replaceState(null, "", "/invite");
      const response = await fetch("/api/invitations/consume", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
      if (response.status === 401) {
        router.push("/login?next=%2Finvite");
        return;
      }
      const result = await response.json() as { agreementId?: string };
      if (!response.ok || !result.agreementId) throw new Error("Undangan tidak berlaku untuk akun ini atau sudah kedaluwarsa.");
      sessionStorage.removeItem(TOKEN_KEY);
      window.location.replace(`/agreements/${result.agreementId}`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Undangan tidak dapat dibuka."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><section className="auth-card">
    <Link href="/" className="auth-brand"><span className="brand-mark"><ShieldCheck size={17}/></span>trustproof</Link>
    <div className="eyebrow">UNDANGAN PEMINJAMAN</div><h1>Kamu diundang meninjau perjanjian</h1>
    <p className="auth-intro">Akses terikat pada akun target. Isi perjanjian baru dimuat setelah token undangan cocok dengan akun yang masuk.</p>
    {error && <div className="auth-alert" role="alert">{error}</div>}
    <button className="primary-button full" disabled={busy} onClick={() => void openInvite()}>{busy ? "Memeriksa akun…" : "Buka perjanjian"}<ArrowRight size={16}/></button>
    <div className="auth-footnote">Token tersimpan di fragment URL, tidak dikirim ke server melalui URL/referrer; link tidak berisi kunci dekripsi.</div>
  </section></main>;
}
