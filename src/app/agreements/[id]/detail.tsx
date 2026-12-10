"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import canonicalize from "canonicalize";
import { ArrowLeft, Check, Download, LockKeyhole, ShieldCheck } from "lucide-react";
import { bytes, decryptAs, listPeople, sign, verifyProof, type Proof } from "@/lib/crypto";
import { matchesPinnedParticipant, pinParticipant } from "@/lib/trust";
import { saveProof } from "@/lib/storage";

type LoanContent = { contentSchema: string; item: { name: string; assetCode: string | null; condition: string; accessories: string }; loan: { startsAt: string; dueAt: string; terms: string }; partyLabels: { owner: string; borrower: string }; note: string };
type View = { agreement: { id: string; state: string; role: "owner" | "borrower"; createdAt: string; updatedAt: string }; proof: Proof };

function parseContent(text: string) {
  const content = JSON.parse(text) as unknown;
  if (!content || typeof content !== "object" || Array.isArray(content)) throw new Error("Isi perjanjian tidak valid.");
  const item = content as Record<string, unknown>;
  const keys = (value: object, expected: string[]) => Object.keys(value).sort().join("|") === [...expected].sort().join("|");
  if (!keys(item, ["contentSchema", "item", "loan", "partyLabels", "note"]) || item.contentSchema !== "trustproof.loan-content.v1" || typeof item.note !== "string") throw new Error("Schema isi tidak didukung.");
  const loanItem = item.item as Record<string, unknown>, loan = item.loan as Record<string, unknown>, labels = item.partyLabels as Record<string, unknown>;
  if (!loanItem || typeof loanItem !== "object" || !keys(loanItem, ["name", "assetCode", "condition", "accessories"]) ||
      typeof loanItem.name !== "string" || typeof loanItem.condition !== "string" || typeof loanItem.accessories !== "string" || !(loanItem.assetCode === null || typeof loanItem.assetCode === "string") ||
      !loan || typeof loan !== "object" || !keys(loan, ["startsAt", "dueAt", "terms"]) || typeof loan.startsAt !== "string" || typeof loan.dueAt !== "string" || typeof loan.terms !== "string" ||
      !labels || typeof labels !== "object" || !keys(labels, ["owner", "borrower"]) || typeof labels.owner !== "string" || typeof labels.borrower !== "string" || new Date(loan.dueAt) <= new Date(loan.startsAt)) throw new Error("Data perjanjian tidak lengkap.");
  return content as LoanContent;
}

export function AgreementDetail({ agreementId, userId }: { agreementId: string; userId: string }) {
  const [view, setView] = useState<View | null>(null);
  const [content, setContent] = useState<LoanContent | null>(null);
  const [cryptoStatus, setCryptoStatus] = useState("Memeriksa proof dan kunci perangkat…");
  const [signatureStatus, setSignatureStatus] = useState<Record<string, boolean>>({});
  const [trusted, setTrusted] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setError("");
    const response = await fetch(`/api/agreements/${agreementId}`, { cache: "no-store" });
    if (!response.ok) throw new Error(response.status === 404 ? "Perjanjian tidak ditemukan atau bukan untuk akun ini." : "Perjanjian gagal dimuat.");
    const next = await response.json() as View;
    const verification = await verifyProof(next.proof);
    if (verification.hash !== next.proof.payloadHash) throw new Error("Hash payload tidak cocok.");
    const validRows = Object.fromEntries(verification.rows.map((row) => [row.role, row.valid]));
    setSignatureStatus(validRows);
    setView(next);
    try { saveProof(next.proof); } catch { /* local export remains available from this view */ }
    const localPeople = await listPeople();
    const party = next.proof.payload.header[next.agreement.role];
    const other = next.proof.payload.header[next.agreement.role === "owner" ? "borrower" : "owner"];
    const own = localPeople.find((person) => person.id === userId);
    if (!own || party.userId !== userId || own.signingKid !== party.signingKid || own.encryptionKid !== party.encryptionKid) {
      setCryptoStatus("Private key perangkat ini tidak cocok atau tidak tersedia. Login tidak memulihkan key.");
      return;
    }
    const pinMatches = matchesPinnedParticipant(other.userId, other.signingKid, other.encryptionKid);
    setTrusted(pinMatches);
    try {
      const plaintext = await decryptAs(userId, other.encryptionPublicJwk, next.proof.payload.header, next.proof.payload.encryption);
      const text = new TextDecoder("utf-8", { fatal: true }).decode(plaintext);
      if (canonicalize(JSON.parse(text)) !== text) throw new Error("Konten bukan JSON canonical.");
      setContent(parseContent(text));
      setCryptoStatus(pinMatches ? "Isi berhasil didekripsi; fingerprint cocok dengan pin lokal." : "Isi berhasil didekripsi; fingerprint counterpart belum dipin di perangkat ini.");
    } catch {
      setContent(null);
      setCryptoStatus("Payload proof terbaca, tetapi isi terkunci atau tidak dapat didekripsi dengan key perangkat ini.");
    }
  }, [agreementId, userId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { load().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Perjanjian gagal dimuat.")); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const roleName = view?.agreement.role === "owner" ? "pemilik" : "peminjam";
  const maySign = view?.agreement.role === "borrower" && view.agreement.state === "awaiting_borrower" && content && signatureStatus.owner && trusted;

  async function signAgreement() {
    if (!view || !content || !consent) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const agreementSignature = await sign(userId, bytes(view.proof.payload));
      const challengeResponse = await fetch(`/api/agreements/${agreementId}/sign/challenge`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ agreementSignature }),
      });
      const challengeResult = await challengeResponse.json() as { challenge?: Record<string, unknown> };
      if (!challengeResponse.ok || !challengeResult.challenge) throw new Error("Server menolak challenge tanda tangan. Muat ulang dan periksa status undangan.");
      const challengeSignature = await sign(userId, bytes(challengeResult.challenge));
      const response = await fetch(`/api/agreements/${agreementId}/sign`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId: challengeResult.challenge.challengeId, challengeSignature, agreementSignature }),
      });
      if (!response.ok) throw new Error("Tanda tangan peminjam gagal diverifikasi server.");
      setNotice("Tanda tangan valid. Status selesai hanya setelah transaksi server berhasil.");
      setConsent(false);
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Tanda tangan gagal."); }
    finally { setBusy(false); }
  }

  function exportProof() {
    if (!view) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(view.proof, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = `trustproof-${agreementId}.json`; link.click(); URL.revokeObjectURL(url);
  }

  function confirmTrust() {
    if (!view) return;
    const other = view.proof.payload.header[view.agreement.role === "owner" ? "borrower" : "owner"];
    pinParticipant(other.userId, other.signingKid, other.encryptionKid);
    setTrusted(true);
    setCryptoStatus("Fingerprint counterpart dipin secara lokal. Ini hanya mencatat pilihanmu pada browser ini.");
  }

  return <main className="auth-shell cloud-workspace"><section className="auth-card cloud-card agreement-detail-card">
    <Link href="/dashboard" className="back-link"><ArrowLeft size={15}/>Ruang kerja</Link>
    <Link href="/" className="auth-brand"><span className="brand-mark"><ShieldCheck size={17}/></span>trustproof</Link>
    <div className="eyebrow">PERJANJIAN · {roleName.toUpperCase()}</div><h1>Kesepakatan peminjaman</h1>
    <p className="auth-intro">ID {agreementId} · {view?.agreement.state ?? "Memuat status…"}</p>
    {error && <div className="auth-alert" role="alert">{error}</div>}
    {notice && <div className="auth-message" role="status">{notice}</div>}
    {!view ? <div className="key-onboarding-state">Memuat payload terenkripsi…</div> : <>
      <div className="agreement-integrity"><div><b>{signatureStatus.owner ? "Signature pemilik valid" : "Signature pemilik tidak valid"}</b><span>{signatureStatus.borrower ? "Signature peminjam valid" : "Signature peminjam belum ada"}</span></div><button className="secondary-button" onClick={exportProof}><Download size={15}/>Ekspor proof</button></div>
      <div className="hash-box"><span>SHA-256 · CANONICAL PAYLOAD</span><code>{view.proof.payloadHash}</code></div>
      <div className="key-notice"><LockKeyhole size={17}/><span>{cryptoStatus}</span></div>
      {view.agreement.role === "borrower" && !trusted && <div className="trust-confirm-panel">
        <div className="eyebrow">VERIFIKASI IDENTITAS</div><p>Bandingkan fingerprint pemilik di bawah melalui kanal lain. Jangan menyetujui jika tidak cocok.</p>
        <div className="fingerprint-row"><span>ECDSA · SIGNING</span><code>{view.proof.payload.header.owner.signingKid}</code></div>
        <div className="fingerprint-row"><span>ECDH · ENCRYPTION</span><code>{view.proof.payload.header.owner.encryptionKid}</code></div>
        <button className="secondary-button full" onClick={confirmTrust}>Saya sudah membandingkan; pin fingerprint ini</button>
      </div>}
      {content && <section className="agreement-preview detail-preview"><div className="eyebrow">ISI PERJANJIAN · BERHASIL DIDEKRIPSI</div><h2>Peminjaman {content.item.name}</h2><p><b>Kondisi:</b> {content.item.condition}</p><p><b>Kelengkapan:</b> {content.item.accessories || "Tidak dicantumkan"}</p><p><b>Periode:</b> {new Date(content.loan.startsAt).toLocaleString("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" })} — {new Date(content.loan.dueAt).toLocaleString("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" })} WIB</p><p><b>Ketentuan:</b> {content.loan.terms}</p><div className="fingerprint-row"><span>PEMILIK</span><code>{content.partyLabels.owner}</code></div><div className="fingerprint-row"><span>PEMINJAM</span><code>{content.partyLabels.borrower}</code></div></section>}
      {view.agreement.role === "borrower" && view.agreement.state === "awaiting_borrower" && <>
        {content && <label className="consent-row agreement-consent"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)}/><span>Saya sudah membaca isi dan menyetujui payload dengan hash di atas. Kunci ini akan membuat tanda tangan ECDSA pada payload yang sama.</span></label>}
        <button className="primary-button full" disabled={!maySign || !consent || busy} onClick={() => void signAgreement()}>{busy ? "Memverifikasi tanda tangan…" : "Setujui & tanda tangani"}<Check size={16}/></button>
      </>}
      <div className="auth-footnote">Status server dan waktu penerimaan bukan trusted timestamp atau sertifikasi hukum. Proof JSON dapat diverifikasi offline.</div>
    </>}
  </section></main>;
}
