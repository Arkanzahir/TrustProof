"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, KeyRound, LockKeyhole, ShieldCheck } from "lucide-react";
import { bytes, createPerson, listPeople, sign, type Person } from "@/lib/crypto";

type Registration = { registered: false } | { registered: true; keySetId: string; signingKid: string; encryptionKid: string; createdAt: string };

export function KeyOnboarding({ userId, displayName, returnTo = "/dashboard" }: { userId: string; displayName: string; returnTo?: string }) {
  const [person, setPerson] = useState<Person | null>(null);
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function refresh() {
    const [stored, response] = await Promise.all([listPeople(), fetch("/api/keys/me", { cache: "no-store" })]);
    const own = stored.find((entry) => entry.id === userId) ?? null;
    setPerson(own);
    if (response.ok) {
      const status = await response.json() as Registration;
      setRegistration(status);
    } else {
      setError("Status kunci akun tidak dapat diperiksa. Coba muat ulang.");
    }
  }

  useEffect(() => {
    let live = true;
    Promise.all([listPeople(), fetch("/api/keys/me", { cache: "no-store" })]).then(async ([stored, response]) => {
      if (!live) return;
      setPerson(stored.find((entry) => entry.id === userId) ?? null);
      if (!response.ok) throw new Error("Status kunci akun tidak dapat diperiksa. Coba muat ulang.");
      setRegistration(await response.json() as Registration);
    }).catch((cause: unknown) => { if (live) setError(cause instanceof Error ? cause.message : "Kunci lokal tidak dapat dibaca."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [userId]);

  async function register() {
    setBusy(true); setError(""); setMessage("");
    try {
      const localPerson = person ?? await createPerson(displayName || "Pengguna TrustProof", userId);
      setPerson(localPerson);
      const challengeResponse = await fetch("/api/keys/register/challenge", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signingPublicJwk: localPerson.signingPublic, encryptionPublicJwk: localPerson.encryptionPublic }),
      });
      const challengeResult = await challengeResponse.json() as { challenge?: unknown; error?: string };
      if (!challengeResponse.ok || !challengeResult.challenge) throw new Error(challengeResponse.status === 409 ? "Kunci atau challenge pendaftaran sudah ada. Muat ulang untuk memeriksa statusnya." : "Server menolak pendaftaran kunci. Coba lagi.");
      const signature = await sign(userId, bytes(challengeResult.challenge));
      const registrationResponse = await fetch("/api/keys/register", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId: (challengeResult.challenge as { challengeId: string }).challengeId, signature }),
      });
      if (!registrationResponse.ok) {
        await refresh();
        if (registrationResponse.status === 409) throw new Error("Akun ini sudah memiliki kunci aktif. Kunci lokal yang hilang tidak dapat dipulihkan.");
        throw new Error("Proof kepemilikan kunci gagal diverifikasi. Tidak ada kunci yang didaftarkan.");
      }
      const result = await registrationResponse.json() as { keySetId: string; signingKid: string; encryptionKid: string };
      setRegistration({ registered: true, ...result, createdAt: new Date().toISOString() });
      setMessage("Dua public key terdaftar. Private key tetap tersimpan di browser ini.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pendaftaran kunci gagal.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth-shell"><section className="auth-card onboarding-card">
    <Link href="/" className="auth-brand"><span className="brand-mark"><ShieldCheck size={17}/></span>trustproof</Link>
    <div className="eyebrow">PENGATURAN KEAMANAN</div><h1>Siapkan kunci ECC</h1>
    <p className="auth-intro">Kunci tanda tangan dan kunci enkripsi dibuat terpisah. Server menerima public key; private key tetap di perangkat ini.</p>
    {loading ? <div className="key-onboarding-state">Memeriksa kunci akun…</div> : error && !person ? <div className="auth-alert" role="alert">{error}</div> : registration?.registered ? <>
      <div className="key-registered"><Check size={18}/><div><b>Kunci akun terdaftar</b><span>Key set {registration.keySetId.slice(0,8)}…</span></div></div>
      {person ? <div className="key-fingerprint-list"><div><span>ECDSA P-256 · SIGNING</span><code>{registration.signingKid}</code></div><div><span>ECDH P-256 · ENCRYPTION</span><code>{registration.encryptionKid}</code></div></div> : <div className="auth-alert"><b>Private key tidak ada di browser ini.</b><span>Login tidak memulihkan private key. Pendaftaran akun tidak akan mengganti kunci lama atau membuka arsip yang terkunci.</span></div>}
      {message && <div className="auth-message" role="status">{message}</div>}
      {registration?.registered && <Link className="secondary-button full onboarding-dashboard-link" href={returnTo}>Lanjutkan <ArrowRight size={16}/></Link>}
    </> : <>
      <div className="key-step"><div><KeyRound size={18}/></div><span><b>1. Buat pasangan kunci lokal</b><small>Private key nonextractable disimpan di IndexedDB.</small></span></div>
      <div className="key-step"><div><LockKeyhole size={18}/></div><span><b>2. Buktikan kepemilikan</b><small>Signing key menandatangani challenge server sekali pakai.</small></span></div>
      {person && <div className="auth-message">Kunci lokal sudah ada untuk akun ini. Tombol akan memakai pasangan yang sama.</div>}
      {error && <div className="auth-alert" role="alert">{error}</div>}
      <button className="primary-button full" disabled={busy} onClick={() => void register()}>{busy ? "Mendaftarkan public key…" : person ? "Daftarkan kunci tersimpan" : "Buat & daftarkan kunci"}<ArrowRight size={16}/></button>
    </>}
    <form action="/auth/signout" method="post" className="auth-signout"><button type="submit">Keluar akun</button></form>
    <div className="auth-footnote">Kehilangan browser storage berarti private key tidak bisa dipulihkan. Password akun tidak mencadangkan kunci.</div>
  </section></main>;
}
