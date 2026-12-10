# TrustProof
**Every agreement deserves proof.**

Proyek akademik: implementasi Elliptic Curve Cryptography untuk pengamanan dan verifikasi integritas kesepakatan digital antar pengguna berbasis web. Studi kasus MVP: peminjaman barang antara pemilik dan peminjam.

> Status 10 Desember 2026: repository spesifikasi dan referensi desain. Aplikasi, migrasi database, pengujian kriptografi, deployment, dan sertifikasi belum dibuat. Checklist di bawah adalah pekerjaan implementasi, bukan hasil pengujian.

**Deadline:** 17 Desember 2026, pukul **10.00 WIB (UTC+7)**. Demo maksimal **5 menit**.

## Mulai di sini
1. Baca [PRD.md](PRD.md) untuk produk, scope, acceptance criteria, routes, milestones, dan demo.
2. Ikuti [AGENTS.md](AGENTS.md) saat implementasi oleh AI Work.
3. Baca [DESIGN](docs/DESIGN.md), [ARCHITECTURE](docs/ARCHITECTURE.md), [SECURITY](docs/SECURITY.md), dan [TEST_PLAN](docs/TEST_PLAN.md).
4. Referensi resmi dan pemetaan materi tersedia di [SOURCES](docs/SOURCES.md); crop screenshot pengguna tersedia di [referensi desain](docs/references/design/README.md).

## MVP yang direncanakan
- Dua akun nyata: pemilik dan peminjam, masing-masing dengan kunci sendiri.
- Supabase Auth untuk sesi akun, ditambah autentikasi penguasaan public key melalui ECDSA challenge-response pada operasi sensitif.
- ECDSA P-256 / SHA-256: dua signature atas **byte canonical payload yang identik**.
- Pasangan kunci **ECDH P-256 terpisah**; ECDH + HKDF-SHA256 + AES-256-GCM untuk berbagi isi perjanjian terenkripsi.
- Ekspor proof JSON dan verifikasi lokal tanpa mengandalkan status database; tes manipulasi yang benar-benar menjalankan verifikasi.
- PDF/print adalah representasi yang dapat dibaca, bukan PDF dengan tanda tangan PAdES.
- Light mode putih/teal `#0D9488`, Inter/Geist, Next.js + TypeScript + Tailwind + shadcn/ui + Supabase Postgres + Web Crypto API.

## Keputusan penting
Payload yang ditandatangani berisi header identitas kunci dan ciphertext. Isi peminjaman dienkripsi sebelum dikirim ke server. Kedua pengguna membaca hasil dekripsi yang sama sebelum menyetujui signature. Server dapat memverifikasi signature tanpa memperoleh plaintext atau private key. Verifikator publik dapat memverifikasi integritas ciphertext, tetapi tidak membaca ketentuan privat tanpa kunci dekripsi.

Signature membuktikan penguasaan kunci dan integritas byte; identitas manusia memerlukan pembandingan fingerprint melalui kanal lain. Ini proyek akademik, **tanpa klaim sertifikasi hukum, CA, tanda tangan tersertifikasi, atau trusted timestamp**.

## Rencana implementasi
- [ ] M0: scaffold, desain dasar, Supabase Auth.
- [ ] M1: registry kunci, persistence dan challenge-response.
- [ ] M2: encrypted sharing dan payload canonical.
- [ ] M3: dual signatures, state machine dan RLS.
- [ ] M4: independent verifier, export dan tamper tests.
- [ ] M5: UX, rehearsal demo, laporan dan deployment opsional.

Belum ada `package.json` atau perintah menjalankan aplikasi. Implementer harus membuat scaffold terpisah di repository ini, memilih versi dependensi yang masih didukung, mengunci lockfile, lalu memperbarui README dengan instruksi yang benar-benar diuji.

Repository ini terpisah dari 3dutopia. Jangan menyalin konfigurasi, data, kredensial, atau dependensinya. Tidak ada file PDF kuliah atau screenshot penuh pribadi yang disertakan.
