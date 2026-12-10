"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import canonicalize from "canonicalize";
import { ArrowLeft, ArrowRight, Check, Copy, ShieldCheck } from "lucide-react";
import { bytes, decryptAs, encryptForPublic, fromB64, listPeople, randomId, randomToken, sign, type Person } from "@/lib/crypto";
import { pinParticipant } from "@/lib/trust";

type Participant = { userId: string; displayName: string; accountCode: string; signingKid: string; encryptionKid: string; signingPublicJwk: JsonWebKey; encryptionPublicJwk: JsonWebKey };
type LoanContent = { contentSchema: string; item: { name: string; assetCode: string | null; condition: string; accessories: string }; loan: { startsAt: string; dueAt: string; terms: string }; partyLabels: { owner: string; borrower: string }; note: string };

function hashHex(data: Uint8Array) { return Array.from(data, (byte) => byte.toString(16).padStart(2, "0")).join(""); }

export function NewAgreementForm({ userId, initialAccountCode }: { userId: string; initialAccountCode: string }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [profile, setProfile] = useState<{ displayName: string; keysRegistered: boolean } | null>(null);
  const [accountCode, setAccountCode] = useState(initialAccountCode);
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [fingerprintsCompared, setFingerprintsCompared] = useState(false);
  const [itemName, setItemName] = useState("");
  const [condition, setCondition] = useState("");
  const [accessories, setAccessories] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [terms, setTerms] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    Promise.all([listPeople(), fetch("/api/profile", { cache: "no-store" })]).then(async ([stored, response]) => {
      if (!response.ok) throw new Error("Profil akun belum dapat dimuat.");
      const result = await response.json() as { displayName: string; keysRegistered: boolean };
      setPeople(stored); setProfile(result);
      if (!stored.some((person) => person.id === userId) || !result.keysRegistered) setError("Kunci perangkat akun ini belum tersedia. Selesaikan pengaturan kunci terlebih dahulu.");
    }).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Pengaturan akun tidak dapat dimuat."));
  }, [userId]);

  async function lookup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setParticipant(null); setFingerprintsCompared(false);
    try {
      const response = await fetch("/api/participants/lookup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accountCode: accountCode.trim() }) });
      const result = await response.json() as { participant?: Participant };
      if (!response.ok || !result.participant) throw new Error(response.status === 404 ? "Kode tidak ditemukan atau akun belum memiliki kunci aktif." : "Pencarian akun gagal.");
      setParticipant(result.participant);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Pencarian akun gagal."); }
    finally { setBusy(false); }
  }

  async function freeze(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const owner = people.find((person) => person.id === userId);
      if (!owner || !participant || !profile?.keysRegistered) throw new Error("Lengkapi akun dan penerima terlebih dahulu.");
      if (!fingerprintsCompared) throw new Error("Bandingkan dan konfirmasi kedua fingerprint lewat kanal lain.");
      if (!itemName.trim() || !condition.trim() || !terms.trim() || !startsAt || !dueAt) throw new Error("Lengkapi semua kolom perjanjian.");
      const start = new Date(`${startsAt}T00:00:00+07:00`), due = new Date(`${dueAt}T23:59:00+07:00`);
      if (Number.isNaN(start.getTime()) || Number.isNaN(due.getTime()) || due <= start || dueAt <= startsAt) throw new Error("Tanggal kembali harus sesudah tanggal mulai.");

      const agreementId = randomId(), createdAt = new Date().toISOString();
      const header = {
        schema: "trustproof.agreement.v1", purpose: "loan-agreement", agreementId, version: 1,
        replacesAgreementId: null, createdAt, signatureAlgorithm: "ECDSA-P256-SHA256", canonicalization: "RFC8785",
        owner: { userId, signingKid: owner.signingKid, encryptionKid: owner.encryptionKid, signingPublicJwk: owner.signingPublic, encryptionPublicJwk: owner.encryptionPublic },
        borrower: { userId: participant.userId, signingKid: participant.signingKid, encryptionKid: participant.encryptionKid, signingPublicJwk: participant.signingPublicJwk, encryptionPublicJwk: participant.encryptionPublicJwk },
      };
      const content: LoanContent = {
        contentSchema: "trustproof.loan-content.v1",
        item: { name: itemName.trim(), assetCode: null, condition: condition.trim(), accessories: accessories.trim() },
        loan: { startsAt: start.toISOString(), dueAt: due.toISOString(), terms: terms.trim() },
        partyLabels: { owner: profile.displayName || "Pemilik", borrower: participant.displayName || "Peminjam" },
        note: "",
      };
      const encryption = await encryptForPublic(userId, participant.encryptionPublicJwk, header, bytes(content));
      const payload = { header, encryption };
      const previewCheck = await decryptAs(userId, participant.encryptionPublicJwk, header, encryption);
      const previewText = new TextDecoder("utf-8", { fatal: true }).decode(previewCheck);
      if (canonicalize(JSON.parse(previewText)) !== previewText || previewText !== canonicalize(content)) throw new Error("Preview hasil dekripsi tidak sama dengan isi yang disetujui.");
      const agreementSignature = await sign(userId, bytes(payload));
      const invitationToken = randomToken();
      const tokenHash = hashHex(new Uint8Array(await crypto.subtle.digest("SHA-256", fromB64(invitationToken))));
      pinParticipant(participant.userId, participant.signingKid, participant.encryptionKid);

      const challengeResponse = await fetch("/api/agreements/freeze/challenge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ payload, invitationTokenHash: tokenHash }) });
      const challengeResult = await challengeResponse.json() as { challenge?: Record<string, unknown> };
      if (!challengeResponse.ok || !challengeResult.challenge) throw new Error("Server tidak dapat menyiapkan challenge. Periksa koneksi dan migrasi database.");
      const challengeSignature = await sign(userId, bytes(challengeResult.challenge));
      const freezeResponse = await fetch("/api/agreements/freeze", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId: challengeResult.challenge.challengeId, challengeSignature, agreementSignature, payload, invitationTokenHash: tokenHash, invitationToken }),
      });
      const result = await freezeResponse.json() as { invitationUrl?: string };
      if (!freezeResponse.ok || !result.invitationUrl) throw new Error("Perjanjian tidak berhasil dikunci. Tidak ada perubahan yang disimpan.");
      setInviteUrl(result.invitationUrl);
      setNotice("Payload terenkripsi tersimpan. Signature pemilik valid; undangan siap dibagikan.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pembuatan perjanjian gagal.");
    } finally { setBusy(false); }
  }

  async function copyInvite() {
    try { await navigator.clipboard.writeText(inviteUrl); setNotice("Link undangan disalin. Kirim sendiri kepada peminjam."); }
    catch { setError("Salin manual link undangan di bawah ini."); }
  }

  return <main className="auth-shell cloud-workspace"><section className="auth-card cloud-card new-agreement-card">
    <Link href="/dashboard" className="back-link"><ArrowLeft size={15}/>Ruang kerja</Link>
    <Link href="/" className="auth-brand"><span className="brand-mark"><ShieldCheck size={17}/></span>trustproof</Link>
    <div className="eyebrow">PERJANJIAN BARU · VERSI 1</div><h1>Buat kesepakatan</h1>
    <p className="auth-intro">Isi dienkripsi di perangkat ini. Server hanya menerima payload terenkripsi dan bukti tanda tangan.</p>
    {!participant ? <form className="lookup-form" onSubmit={lookup}>
      <label>Kode akun peminjam<input required minLength={32} maxLength={32} pattern="[a-f0-9]{32}" autoComplete="off" value={accountCode} onChange={(event) => setAccountCode(event.target.value.toLowerCase())} placeholder="32 karakter heksadesimal"/></label>
      <button className="secondary-button full" disabled={busy}>{busy ? "Memeriksa…" : "Periksa akun & fingerprint"}<ArrowRight size={15}/></button>
    </form> : inviteUrl ? <div className="invite-success">
      <div className="success-mark"><Check size={19}/></div><h2>Perjanjian terkunci</h2><p>{notice}</p>
      <label>Link undangan peminjam<input readOnly value={inviteUrl}/></label><button className="primary-button full" onClick={() => void copyInvite()}><Copy size={15}/>Salin link undangan</button>
      <p className="auth-footnote">Link hanya membawa peminjam ke perjanjian. Akses tetap terikat pada akun target; link tidak berisi kunci dekripsi.</p>
      <Link className="secondary-button full" href="/dashboard">Kembali ke ruang kerja</Link>
    </div> : <>
      <div className="participant-result">
        <div className="participant-heading"><div className="brand-mark"><Check size={16}/></div><div><b>{participant.displayName || "Pengguna TrustProof"}</b><span>Kode akun cocok · public key aktif</span></div></div>
        <div className="fingerprint-row"><span>ECDSA · SIGNING</span><code>{participant.signingKid}</code></div>
        <div className="fingerprint-row"><span>ECDH · ENCRYPTION</span><code>{participant.encryptionKid}</code></div>
        <label className="consent-row pin-consent"><input type="checkbox" checked={fingerprintsCompared} onChange={(event) => setFingerprintsCompared(event.target.checked)}/><span>Saya sudah membandingkan kedua fingerprint lengkap melalui kanal lain dan menyimpan kepercayaan pada perangkat ini.</span></label>
      </div>
      <form className="cloud-agreement-form" onSubmit={freeze}>
        <label>Nama barang<input required maxLength={120} value={itemName} onChange={(event) => setItemName(event.target.value)} placeholder="Misalnya kamera atau laptop"/></label>
        <label>Kondisi awal<textarea required maxLength={2000} rows={3} value={condition} onChange={(event) => setCondition(event.target.value)} placeholder="Catat kondisi saat barang diserahkan"/></label>
        <label>Kelengkapan<textarea maxLength={1000} rows={2} value={accessories} onChange={(event) => setAccessories(event.target.value)} placeholder="Charger, tas, kabel…"/></label>
        <div className="date-fields"><label>Tanggal mulai<input required type="date" value={startsAt} onChange={(event) => setStartsAt(event.target.value)}/></label><label>Tanggal kembali<input required type="date" value={dueAt} onChange={(event) => setDueAt(event.target.value)}/></label></div>
        <label>Ketentuan<textarea required maxLength={4000} rows={4} value={terms} onChange={(event) => setTerms(event.target.value)} placeholder="Syarat peminjaman dan pengembalian"/></label>
        <section className="agreement-preview"><div className="eyebrow">PREVIEW FINAL · DIENKRIPSI SETELAH DISETUJUI</div><h2>{itemName.trim() ? `Peminjaman ${itemName.trim()}` : "Nama barang belum diisi"}</h2><p><b>Kondisi:</b> {condition.trim() || "Belum diisi"}</p><p><b>Kelengkapan:</b> {accessories.trim() || "Tidak dicantumkan"}</p><p><b>Periode:</b> {startsAt || "—"} s.d. {dueAt || "—"}</p><p><b>Ketentuan:</b> {terms.trim() || "Belum diisi"}</p><small>Pemilik: {profile?.displayName || "Kamu"} · Peminjam: {participant.displayName || "Pengguna TrustProof"}</small></section>
        <label className="consent-row"><input type="checkbox" required/><span>Saya telah membaca preview ini dan menyetujui isi perjanjian. Versi akan dikunci setelah saya tanda tangani.</span></label>
        {notice && <div className="auth-message" role="status">{notice}</div>}
        {error && <div className="auth-alert" role="alert">{error}</div>}
        <button className="primary-button full" disabled={busy || !fingerprintsCompared || !profile?.keysRegistered || !people.some((person) => person.id === userId)}>{busy ? "Mengenkripsi & menandatangani…" : "Kunci versi & tanda tangani"}<ArrowRight size={16}/></button>
      </form>
    </>}
    {error && !inviteUrl && !participant && <div className="auth-alert" role="alert">{error}</div>}
  </section></main>;
}
