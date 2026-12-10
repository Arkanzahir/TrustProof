# Architecture & protocol contract

Versi 1.0 · kontrak protokol; demo lokal dan cloud account/agreement routes tersedia dalam pengerjaan.
Normatif: MUST/wajib = gate P0. Perubahan protokol memerlukan schema version baru, fixture dan update dokumen.

## 1. Batas komponen
```mermaid
flowchart LR
 A[Browser A: private ECDSA + ECDH] -->|public keys, ciphertext, signatures| N[Next.js API]
 B[Browser B: private ECDSA + ECDH] -->|public keys, ciphertext, signatures| N
 N --> S[Supabase Auth + Postgres]
 A <-->|manual account code and fingerprint comparison| B
 E[Exported proof JSON] --> V[Local independent verifier]
 A --> E
 B --> E
```

Frontend: Next.js App Router + TypeScript strict, Tailwind, shadcn/ui. Komponen crypto dan plaintext hanya client-side; jangan melewati server component props, SSR/telemetry atau URL. Web Crypto API untuk operasi kunci/crypto. JCS memakai library teruji dengan versi dikunci; jangan menulis serializer object-sort sederhana sebagai pengganti RFC 8785.

Backend: Node runtime route handlers dengan Web Crypto publik untuk verifikasi ECDSA. Supabase Auth memvalidasi akun/sesi; Postgres menerapkan constraints dan transaksi. Tidak ada fungsi decrypt server. Pilih paket versi didukung saat implementasi, commit lockfile dan catat versi aktual.

Struktur implementasi saat ini (ringkasan; lihat `src/` untuk sumber lengkap):
```text
src/app/                       pages + route handlers
src/components/                UI reusable
src/lib/crypto/                jcs, schema, keys, ecdsa, ecdh, envelopes
src/lib/verifier/              pure local verification; no API dependency
src/lib/client/key-store/      IndexedDB + fingerprint pins
src/lib/server/               session, authorization, challenge, persistence
supabase/migrations/          initial schema/grants/RLS/transactional RPCs (applied on configured test project)
tests/crypto/ tests/api/ tests/rls/ tests/e2e/
```

## 2. Primitive dan format
| Item | Ketentuan |
| --- | --- |
| Signature/auth | ECDSA, namedCurve P-256, hash SHA-256 |
| Key agreement | ECDH, namedCurve P-256, pasangan independen dari ECDSA |
| Derivasi | ECDH deriveBits 256; HKDF SHA-256; salt acak 32 byte |
| Content cipher | AES-GCM key 256 bit, IV acak 12 byte, tagLength 128 |
| Signature encoding | raw IEEE P1363 r||s, masing-masing 32 byte big-endian; total 64 byte |
| Binary transport | base64url RFC 4648 URL alphabet, tanpa padding; strict decode/re-encode equality |
| Digest | SHA-256 byte, base64url tanpa padding |
| JSON bytes | RFC 8785/JCS -> UTF-8, tanpa BOM/newline tambahan |
| Randomness | crypto.getRandomValues / native generateKey, bukan Math.random |
| Public key ID | RFC 7638 JWK thumbprint SHA-256 dari {crv,kty,x,y}; tampil lengkap saat compare |

JWK publik hanya kty="EC", crv="P-256", x/y valid berukuran 32 byte. Tolak private field d, titik tidak valid, curve/algorithm lain dan key usage yang tak sesuai. Public material boleh sama format JWK tetapi signing key dan encryption key **wajib berbeda**. Registry juga menolak penggunaan titik publik yang sama lintas tujuan dalam key set.

generateKey ECDSA private usage ["sign"]; ECDH private usage ["deriveBits"]; extractable=false untuk private CryptoKey; public key dapat diekspor. Key hasil turunan diimport sebagai AES nonextractable. Hindari salinan raw key lebih lama dari kebutuhan. Pembangkitan nonce ECDSA diserahkan pada Web Crypto, bukan diatur sendiri.

## 3. Isi privat (LoanContentV1)
Objek dengan exact fields; tidak ada arbitrary nested fields:
- contentSchema: literal "trustproof.loan-content.v1".
- item: { name: string 1..120, assetCode: string|null max80, condition: string 1..2000, accessories: string max1000 }.
- loan: { startsAt: ISO UTC string, dueAt: ISO UTC string, terms: string 1..4000 }.
- partyLabels: { owner: string 1..80, borrower: string 1..80 } (pseudonim, bukan klaim identitas).
- note: string max1000.

Validasi waktu dueAt > startsAt, tanggal valid; simpan UTC format YYYY-MM-DDTHH:mm:ss.sssZ, tampilkan WIB. Tidak ada uang float, file, HTML atau signature di content v1. Default absent fields diwujudkan sebelum canonicalization (opsional null/string kosong sesuai schema). NFC dan trim hanya pada tahap form sebelum freeze; jangan mengubah Unicode saat verifikasi. loan content canonical <=16 KiB.

Nama barang/labels/terms tidak diduplikasi plaintext dalam metadata DB. Dashboard memakai label netral agreement ID sebelum dekripsi lokal.

## 4. HeaderV1 dan SignedPayloadV1
Header wajib:
```text
{
  schema: "trustproof.agreement.v1",
  purpose: "loan-agreement",
  agreementId: random UUID,
  version: 1,
  replacesAgreementId: UUID | null,
  createdAt: ISO UTC string (creator-claimed),
  signatureAlgorithm: "ECDSA-P256-SHA256",
  canonicalization: "RFC8785",
  owner: PartyKeySnapshot,
  borrower: PartyKeySnapshot
}
PartyKeySnapshot = {
  userId: Supabase UUID,
  signingKid: base64url JWK thumbprint,
  encryptionKid: base64url JWK thumbprint,
  signingPublicJwk: {kty:"EC", crv:"P-256", x, y},
  encryptionPublicJwk: {kty:"EC", crv:"P-256", x, y}
}
SignedPayloadV1 = {
  header: HeaderV1,
  encryption: {
    suite: "ECDH-P256-HKDF-SHA256-A256GCM",
    salt: base64url(32 bytes),
    iv: base64url(12 bytes),
    tagLength: 128,
    ciphertext: base64url(Web Crypto ciphertext || GCM tag)
  }
}
```
Blok di atas adalah schema, bukan JSON fixture dengan signature valid. Implementer wajib membuat fixture sintetis nyata.

owner.userId != borrower.userId; snapshot key harus cocok registry saat freeze. Semua object exact-field; tolak unknown fields, duplicate JSON member names, undefined, NaN/Infinity, bilangan di luar schema, malformed Unicode dan input base64 noncanonical. Jangan mempercayai field payloadHash dari klien. version adalah integer 1 pada P0; mengganti kesepakatan membuat agreementId baru. replacesAgreementId hanya referensi informatif, tidak mencabut atau memindahkan consent lama.

## 5. Encrypted sharing, langkah eksak
1. A memilih registry key set B, membandingkan fingerprint lengkap signing+ECDH out-of-band dan pin. Header mencantumkan kedua snapshot.
2. Encode contentBytes = UTF8(JCS(LoanContentV1)). Browser A menyimpan draft lokal, bukan server.
3. aad = UTF8(JCS(HeaderV1)). info = UTF8("TrustProof/loan/aes256gcm/v1") || byte(0) || SHA256(aad).
4. Z_A = ECDH(privateECDH_A, publicECDH_B), deriveBits length256.
5. Import Z_A sementara sebagai HKDF key; derive 256 bit dengan hash SHA-256, fresh salt32, info di atas; import hasil sebagai AES-GCM nonextractable. Bersihkan referensi byte raw setelah dipakai (JS tidak menjamin zeroization).
6. Encrypt contentBytes dengan fresh IV12, additionalData=aad, tagLength=128. Web Crypto menggabungkan ciphertext dan tag; jangan memotong tag saat transport.
7. Bentuk SignedPayloadV1. Unggah payload setelah challenge action-bound. Backend memvalidasi header/registry dan membekukan canonical bytes.
8. A/B mengambil **payload final dari server**, memvalidasi schema, key IDs dan hash. B derive Z_B=ECDH(privateECDH_B, publicECDH_A); HKDF dengan salt/info identik menghasilkan AES key sama.
9. Dekripsi; kegagalan GCM -> berhenti tanpa menampilkan plaintext parsial. Parse content secara strict, canonicalize lagi dan pastikan bytes sama dengan plaintext decrypted. Render semua ketentuan dan role dari objek yang diverifikasi.
10. A/B baru boleh consent/sign setelah decrypt dan pemeriksaan key/versi sukses. Server tidak bisa membuktikan manusia membaca preview; itu batas UI consent.

P0 memakai static-static ECDH per key set, dengan salt dan IV baru pada setiap enkripsi. Tidak ada forward secrecy. Jangan menggunakan Z langsung sebagai AES key. Tidak ada secret atau decrypt key di link undangan. Salt/IV/info/AAD bukan secret; ECDH private/shared secret/AES key adalah secret.

## 6. Dual signatures dan proof export
canonicalBytes = UTF8(JCS(SignedPayloadV1)).
payloadHash = base64url(SHA256(canonicalBytes)).
A dan B masing-masing memanggil subtle.sign({name:"ECDSA",hash:"SHA-256"}, privateSigningKey, canonicalBytes).
Signature record = { role:"owner"|"borrower", userId, signingKid, signature:base64url(raw64) }.

Hash untuk display dibuat terpisah; jangan memasukkan digest ke subtle.sign di atas. Dua signature terikat ke role melalui snapshot header dan key yang dipilih verifier. Role/user/kid record harus sama dengan header. Signature A disimpan sebelum B; signature B tidak menandatangani record A.

ProofBundleV1 = {
  format: "trustproof.proof.v1",
  payload: SignedPayloadV1,
  payloadHash: computed digest,
  signatures: [SignatureRecord (maksimal 2, role unik)],
  receipts: optional [{role, receivedAt}] (UNTRUSTED server metadata)
}.
Tidak ada private key, Z, AES key, Supabase token, email atau invitation token. Batas impor/export <=128 KiB; payload canonical <=64 KiB. Receipt timestamp bukan bukti waktu terpercaya.

Verifier offline:
1. Strict parse/batas ukuran/schema allowlist; jangan fetch URL dalam file.
2. Recompute canonicalBytes/hash; mismatch digest -> invalid bundle.
3. Validate public keys dan thumbprints, dua user berbeda dan key separation.
4. Verify tiap raw64 signature terhadap canonicalBytes dengan key role dari header.
5. Hasil terpisah: formatIntegrity, ownerSignature, borrowerSignature, completeness, identityTrust, keyStatusFreshness. Valid 2/2 tidak mengubah trust unknown menjadi trusted.
6. Pinned fingerprint bisa dimasukkan manual secara lokal untuk kedua role dan kedua key. Pin tidak diambil dari proof itu sendiri.
7. Tanpa kunci dekripsi, tampil "signature ciphertext valid; isi privat terkunci". Peserta pada perangkat asal dapat memilih decrypt dengan key lokal tanpa sesi server. Pembukaan key lokal bukan otorisasi akses cloud.
8. Revocation status terbaru dan lifecycle cancel DB tidak diketahui offline. Signature historis valid tidak berarti perjanjian masih aktif saat ini.

ECDSA signature dapat memiliki representasi s yang berbeda namun valid; jangan memakai signature bytes sebagai ID/uniqueness atau bukti timestamp. Integritas yang dimaksud adalah payload, bukan keunikan serialisasi signature.

## 7. Autentikasi public key
Supabase Auth memberi account session; ini **bukan** passwordless ECC login. MVP memakai login akun + challenge-response penguasaan kunci untuk registrasi, freeze/invite, sign, cancel/decline dan revoke/reset yang memungkinkan. Jangan mengklaim login hanya public key bila belum membangun integrasi sesi khusus.

Challenge message exact schema:
```text
{
 schema:"trustproof.auth-challenge.v1",
 purpose:"TrustProof/action-auth",
 origin: server configured exact origin,
 challengeId: UUID,
 nonce: base64url(random32),
 userId: validated auth UID,
 sessionBinding: SHA256(validated auth session_id),
 signingKid: expected key thumbprint,
 action: allowlisted operation,
 requestHash: SHA256(UTF8(JCS(actionBody))),
 issuedAt: server UTC,
 expiresAt: issuedAt + 120 seconds
}
```
Server menyimpan seluruh challenge/context. Klien menandatangani UTF8(JCS(message)) dengan ECDSA signing key; tidak menerima nonce klien atau field kontekstual yang ditulis ulang. Backend merekonstruksi pesan, memverifikasi sesi/user/key/action/requestHash/origin/time dan signature. Challenge dikonsumsi **atomik dalam transaksi operasi** dan hanya sekali. Tantangan auth berbeda domain dari payload perjanjian, sehingga signature auth tidak dapat dipakai sebagai persetujuan.

actionBody untuk sign = {agreementId, version, role, payloadHash, agreementSignature}; untuk freeze = {payload, invitationTokenHash}; untuk lifecycle = {agreementId, expectedState, expectedPayloadHash, decision}. Auth proof fields tidak termasuk requestHash agar tidak melingkar. Request hash di challenge dihitung server dari candidate actionBody; saat eksekusi hitung ulang dan cocokkan.
Untuk registrasi: actionBody={candidateKeySetId, signingPublicJwk, encryptionPublicJwk}. Sesi valid menentukan UID. Candidate signing key menjadi key verifikasi, challenge mengikat fingerprint kedua public keys. Key set pertama memerlukan proof key calon dan sesi akun. Rotasi rutin memerlukan proof kunci lama; kehilangan kunci memakai alur pemulihan akun eksplisit sebagai key baru **untrusted**, bukan memulihkan key lama. Tambahkan rate limit (baseline 10 challenge/menit/user + pembatasan IP) dan payload limits, tanpa mencatat nonce/token di log.

## 8. Schema Postgres untuk migration implementasi
Semua id UUID acak; timestamptz UTC. Nama field boleh snake_case, makna berikut wajib dipertahankan.

| Table | Field utama | Constraints / hak |
| --- | --- | --- |
| profiles | user_id PK/FK auth.users, display_name, public_account_code UNIQUE random>=128bit, created_at | Self read/update display_name; code lookup exact oleh user login, tidak list direktori/email |
| key_sets | id PK, user_id FK, signing_kid UNIQUE, encryption_kid UNIQUE, signing_public_jwk jsonb, encryption_public_jwk jsonb, registration_proof jsonb, created_at, revoked_at nullable, replaced_by nullable | Append-only material; update hanya revocation metadata; satu active set/user via unique partial index |
| agreements | id PK, owner_id FK profiles, borrower_id FK profiles, state enum, replaces_agreement_id nullable, created_at, updated_at | owner!=borrower; status hanya transaksi; peserta fixed setelah freeze |
| agreement_versions | agreement_id FK, version int, canonical_payload text, payload_hash, header jsonb, encryption jsonb, frozen_at | PK(agreement_id,version), CHECK version=1 P0; canonical_payload authority, hash dihitung server; immutable |
| signatures | id PK, agreement_id/version composite FK, role enum, user_id FK, signing_kid FK key_sets.signing_kid, signature bytea, received_at | UNIQUE(agreement_id,version,role), length=64; append-only; role/UID/kid/snapshot dicek transaksi |
| invitations | id PK, agreement_id FK, target_user_id FK, token_hash UNIQUE, expires_at, consumed_at nullable | Simpan SHA256 token random32, bukan token raw; expiry default24h; akses hanya target/owner; sekali consume |
| auth_challenges | id PK, user_id, session_binding, signing_kid, action, request_hash, challenge_message, expires_at, consumed_at nullable | Tidak readable via Data API; atomik consume; purge expired sesudah24h |
| audit_events | id PK, agreement_id nullable, actor_user_id, event_type, payload_hash nullable, server_received_at | Append-only; metadata minimal; bukan tamper-proof log atau trusted timestamp |

Invitation consume menandai link terpakai dan membawa B ke agreement; B tetap participant jika refresh. Token link navigasi, bukan decrypt secret/bearer akses data. Token jangan masuk analytics/referrer; gunakan Referrer-Policy no-referrer pada invite dan redaksi access logs. Login continuation harus allowlisted, tidak open redirect.

### Invariants dan transaksi
- API memverifikasi session via dukungan resmi Supabase; jangan percaya getSession data mentah sebagai bukti server.
- Role dan ownership selalu diturunkan dari auth UID dan rows, bukan request.userId.
- Freeze menyimpan agreement+version+invitation secara atomik setelah validasi key aktif; sign/cancel/decline mengunci agreement row.
- B sign hanya jika awaiting_borrower dan A signature terverifikasi terhadap canonical bytes; check B key snapshot aktif (jika revoked, wajib perjanjian baru).
- Insert signature + state transition + audit event + consume challenge satu transaksi. Concurrent duplicate sign idempotent hanya jika record sama; konflik signature/state ->409, tidak overwrite.
- Cancel/decline tidak menghapus signature yang ada; completed terminal. Tidak mengklaim offline signature mengetahui cancellation.
- Key revoke menghentikan signing baru; snapshot historis tidak diubah atau dihapus. Key lama masih diperlukan untuk decrypt arsip lokal.

### RLS dan akses langsung
RLS aktif semua tabel exposed. Anon tidak membaca record aplikasi. Profiles self-read, counterpart exact-code lookup lewat endpoint; public key snapshot dibagikan hanya ke peserta/alur lookup yang disetujui. Agreement/version/signature/audit hanya dapat dibaca owner/borrower melalui relasi yang aman. Tidak ada public verification URL yang membocorkan data cloud.

Cabut INSERT/UPDATE/DELETE dari anon/authenticated untuk key_sets, agreements, versions, signatures, invitations, challenges, audit. Semua mutasi protokol lewat backend yang melakukan verifikasi crypto dan RPC transaksi terbatas. Jika memakai service-role yang bypass RLS, wajib server-only, cek objek eksplisit dan jangan meneruskan query/table nama dari klien. Jangan membiarkan authenticated memanggil RPC transaksi langsung untuk melewati verifikasi Next.js. SECURITY DEFINER: search_path tetap, revoke public execute, grants minimum. read challenge/invitation hash khusus backend.

RLS read query dengan session user; service role hanya mutasi terkendali. Tes dengan akses REST Supabase langsung wajib membuktikan jalur bypass ditolak, bukan sekadar tes UI.

## 9. Endpoint contract
Semua mutation POST, exact Origin allowlist + CSRF protection sesuai model cookie, JSON schema strict, Cache-Control:no-store, error tanpa data privat.
Semua protected endpoint validasi sesi dan membership per request; UI guard saja tidak cukup.

| Endpoint | Body ringkas | Response |
| --- | --- | --- |
| POST /api/keys/register/challenge | calon key set | Registration challenge |
| POST /api/keys/register | candidate + registration auth proof | Public key set metadata |
| POST /api/auth/challenges | action + candidate actionBody | Action-bound challenge |
| POST /api/keys/revoke | keySetId + expected fingerprint + auth proof | Revocation receipt |
| POST /api/keys/recovery-reset | candidate set + new-key proof + explicit loss acknowledgement | New untrusted key set; old revoked; account recovery controls |
| POST /api/participants/lookup | exact random account code | Minimal UID + public keys; rate limited |
| GET /api/agreements | cursor/status | Participant-only minimal encrypted rows |
| POST /api/agreements/freeze | payload + token hash + auth proof | Frozen hash + account-bound invitation URL; raw token stored only in browser fragment |
| GET /api/agreements/[id] | none | Participant-only payload/signatures/state |
| POST /api/invitations/consume | token | Membership-checked agreement ID |
| POST /api/agreements/[id]/sign | version, role, payloadHash, agreementSignature + auth proof | Verified state/receipt |
| POST /api/agreements/[id]/decision | expectedState, expectedPayloadHash, cancel/decline + auth proof | Terminal state |
| GET /api/agreements/[id]/proof | none | Participant-only bundle; browser re-verifies before export |

Recovery-reset requires recent Supabase reauthentication, rate limit and explicit key-loss acknowledgement; new-key proof cannot establish continuity. Server may allow session-based recovery without old key only through this route, never through normal registration. This tradeoff must appear in UI and tests. If not implemented by deadline, disable reset rather than silently overwrite keys.

401 unauthenticated; 403 unauthorized action (resource existence obscured with404 where appropriate); 409 stale state/key mismatch; 410 challenge/invitation expired; 413 too large; 422 schema/crypto invalid; 429 throttled. No generic `/api/verify` required: independent verifier must run locally.

## 10. Persistence, release dan operation
Private keys disimpan via structured clone CryptoKey ke IndexedDB dengan index origin+userId+kid+purpose. Uji browser terpilih (Chrome dan Edge stabil saat implementasi), reload dan logout/login. Logout menghapus sesi dan plaintext in-memory, bukan key arsip secara otomatis. Browser reset/clear data tidak dapat dipulihkan oleh server. No backup/export private keys P0.

Draft hanya local IndexedDB, hapus setelah freeze jika user setuju; jangan menaruh plaintext di URLs. Public pins lokal per user/counterpart; server tidak dapat mengganti pin secara diam-diam. Tombol lupa perangkat menjelaskan kehilangan akses dan tidak auto-reset key registry.

Deployment opsional Next.js HTTPS + Supabase, origin tetap agar key store tidak pindah. Vercel preview dan production adalah origin berbeda, tidak otomatis berbagi keys. Gunakan akun/kunci demo terpisah untuk tiap origin. .env.example hanya placeholder; server secret tidak NEXT_PUBLIC. Tidak ada provision/deployment yang dilakukan oleh penulisan dokumen ini.
