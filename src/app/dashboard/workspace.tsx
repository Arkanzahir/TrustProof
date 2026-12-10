"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, Copy, KeyRound, Search, ShieldCheck } from "lucide-react";

type Profile = { displayName: string; accountCode: string; keysRegistered: boolean; keySet: null | { signingKid: string; encryptionKid: string; createdAt: string } };
type Participant = { userId: string; displayName: string; accountCode: string; signingKid: string; encryptionKid: string; signingPublicJwk: JsonWebKey; encryptionPublicJwk: JsonWebKey; keyRegisteredAt: string };
type AgreementRow = { id: string; role: "owner" | "borrower"; state: string; createdAt: string; updatedAt: string };

export function Dashboard() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [code, setCode] = useState("");
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [agreements, setAgreements] = useState<AgreementRow[]>([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([fetch("/api/profile", { cache: "no-store" }), fetch("/api/agreements", { cache: "no-store" })]).then(async ([profileResponse, agreementResponse]) => {
      if (!profileResponse.ok) throw new Error("Profil akun belum dapat dimuat.");
      setProfile(await profileResponse.json() as Profile);
      if (agreementResponse.ok) setAgreements((await agreementResponse.json() as { agreements: AgreementRow[] }).agreements);
    }).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Profil akun belum dapat dimuat."));
  }, []);

  async function copyCode() {
    if (!profile) return;
    try {
      await navigator.clipboard.writeText(profile.accountCode);
      setNotice("Kode akun disalin. Bagikan hanya kepada orang yang ingin kamu undang.");
      setError("");
    } catch {
      setError("Browser tidak mengizinkan salin otomatis. Pilih lalu salin kode akun.");
    }
  }

  async function lookup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice(""); setParticipant(null);
    try {
      const response = await fetch("/api/participants/lookup", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accountCode: code.trim() }),
      });
      const result = await response.json() as { participant?: Participant; error?: string };
      if (!response.ok || !result.participant) throw new Error(response.status === 404 ? "Kode tidak ditemukan atau pengguna belum mendaftarkan kunci." : "Pencarian gagal. Coba lagi.");
      setParticipant(result.participant);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pencarian gagal.");
    } finally { setBusy(false); }
  }

  return <main className="auth-shell cloud-workspace">
    <section className="auth-card cloud-card">
      <Link href="/" className="auth-brand"><span className="brand-mark"><ShieldCheck size={17}/></span>trustproof</Link>
      <div className="eyebrow">RUANG KERJA CLOUD</div>
      <h1>Halo{profile?.displayName ? `, ${profile.displayName}` : ""}</h1>
      <p className="auth-intro">Kode akun menghubungkan dua pengguna tanpa membuka alamat email ke direktori publik.</p>

      {!profile ? <div className="key-onboarding-state">Memuat profil…</div> : <div className="account-code-panel">
        <div><span>KODE AKUN KAMU</span><code>{profile.accountCode}</code></div>
        <button className="secondary-button" onClick={() => void copyCode()}><Copy size={15}/>Salin kode</button>
      </div>}
      {notice && <div className="auth-message" role="status">{notice}</div>}
      {error && <div className="auth-alert" role="alert">{error}</div>}

      <div className="key-status-panel">
        <div className="key-status-icon"><KeyRound size={18}/></div>
        <div><b>{profile?.keysRegistered ? "Kunci perangkat terdaftar" : "Kunci perangkat belum terdaftar"}</b><span>{profile?.keysRegistered ? "Private key tetap tersimpan hanya di browser ini." : "Daftarkan public key agar pengguna lain dapat mengundangmu."}</span></div>
        {!profile?.keysRegistered && <Link href="/onboarding/keys" aria-label="Daftarkan kunci"><ArrowRight size={17}/></Link>}
      </div>

      <form className="lookup-form" onSubmit={lookup}>
        <label>Kode akun pengguna yang ingin kamu undang<input required minLength={32} maxLength={32} pattern="[a-f0-9]{32}" autoComplete="off" value={code} onChange={(event) => setCode(event.target.value.toLowerCase())} placeholder="32 karakter heksadesimal"/></label>
        <button className="primary-button full" disabled={busy || !profile?.keysRegistered}><Search size={16}/>{busy ? "Mencari…" : "Periksa akun & fingerprint"}</button>
      </form>

      {participant && <section className="participant-result" aria-live="polite">
        <div className="participant-heading"><div className="brand-mark"><Check size={16}/></div><div><b>{participant.displayName || "Pengguna TrustProof"}</b><span>Kunci publik aktif ditemukan</span></div></div>
        <div className="fingerprint-row"><span>ECDSA · SIGNING</span><code>{participant.signingKid}</code></div>
        <div className="fingerprint-row"><span>ECDH · ENCRYPTION</span><code>{participant.encryptionKid}</code></div>
        <p>Bandingkan kedua fingerprint ini melalui kanal lain sebelum membuat perjanjian.</p>
        <Link className="primary-button full participant-create-link" href={`/agreements/new?accountCode=${participant.accountCode}`}>Lanjut buat perjanjian <ArrowRight size={16}/></Link>
      </section>}
      <section className="cloud-agreements"><div className="cloud-agreements-head"><div><div className="eyebrow">RUANG KERJA</div><h2>Perjanjian cloud</h2></div><span>{agreements.length}</span></div>
        {agreements.length === 0 ? <p>Belum ada perjanjian. Periksa kode akun peminjam untuk membuat yang pertama.</p> : agreements.map((agreement) => <Link className="cloud-agreement-row" href={`/agreements/${agreement.id}`} key={agreement.id}><div><b>Kesepakatan peminjaman</b><span>TP-{agreement.id.slice(0, 8).toUpperCase()} · {agreement.role === "owner" ? "Pemilik" : "Peminjam"}</span></div><span className={`status-chip ${agreement.state}`}>{agreement.state.replaceAll("_", " ")}</span><ArrowRight size={16}/></Link>)}
      </section>
      <div className="auth-footnote">Pencarian kode tidak menampilkan email. Jangan menerima fingerprint hanya dari tautan yang sama.</div>
    </section>
  </main>;
}
