# TrustProof
**Every agreement deserves proof.**

Demo akademik ECC untuk bukti kesepakatan peminjaman barang dua pihak.

> Status 11 Desember 2026: demo lokal dan alur cloud dua akun sudah dijalankan end-to-end pada Supabase project uji. Agreement transaction migration aktif. Ini prototipe akademik, belum audit keamanan dan jangan digunakan untuk perjanjian nyata.

**Deadline akademik:** 17 Desember 2026, 10.00 WIB · demo maksimal 5 menit.

## Jalankan
Node.js 20.9+ dan pnpm 10/11.

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

Buka http://localhost:3000. Untuk demo lokal, buat dua identitas sintetis; buat perjanjian, lalu tanda tangani sebagai peminjam. Kunci demo berada pada IndexedDB browser ini dan proof lokal di localStorage. Untuk cloud, masuk/daftar, buat kunci perangkat, lalu gunakan dua akun dan dua profil browser yang berbeda.

Project URL dan API keys lokal ada di `.env.local` (diabaikan Git). Schema, grants, dan transaction migration sudah dijalankan pada project uji yang dikonfigurasi. Setup project baru ada di [SUPABASE_SETUP](docs/SUPABASE_SETUP.md). Jangan bagikan atau commit server key.

Gunakan akun, nama, dan perjanjian sintetis. Private key hanya tersedia pada browser tempat kunci dibuat; kehilangan browser storage berarti akun tidak dapat menandatangani/dekripsi arsip dengan key lama. Password/key recovery belum tersedia.

## Validasi yang sudah tersedia

```powershell
pnpm exec tsc --noEmit
pnpm lint
pnpm build
pnpm audit --prod
$env:PLAYWRIGHT_BROWSER = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
pnpm test:e2e
```

Tes browser membutuhkan Microsoft Edge terpasang. Dapat mengganti lokasinya melalui `PLAYWRIGHT_BROWSER`. Catatan hasil aktual: [IMPLEMENTATION_LOG](docs/IMPLEMENTATION_LOG.md).

## Fitur
- ECDSA P-256/SHA-256 untuk challenge yang benar-benar ditandatangani pada payload sama oleh dua identitas.
- Kunci ECDSA dan ECDH berbeda; kunci privat nonextractable disimpan di IndexedDB.
- ECDH P-256, HKDF-SHA256, AES-256-GCM dengan salt/IV baru dan AAD header.
- Canonical JSON RFC 8785; ekspor proof dan verifikasi signature secara lokal tanpa login/API.
- Inspector hanya menampilkan metadata dan kunci publik.
- Tes perubahan ciphertext, ekspor/impor proof, dan layout ponsel.
- Supabase Auth, pendaftaran public key dengan challenge bertanda tangan, perjanjian cloud terenkripsi, undangan terikat akun, dan dua tanda tangan.
- Print menghasilkan representasi untuk dibaca, bukan PDF PAdES.

## Batas yang belum selesai
Alur dua akun diuji dengan akun dan data sementara; belum dilakukan matriks RLS lengkap A/B/C/anon, audit independen, deployment publik, recovery key, pencabutan/recovery lifecycle penuh, atau latihan demo lima menit. Jangan menganggap status akun, timestamp receipt atau fingerprint sebagai verifikasi identitas dunia nyata. Persetujuan ini bukan sertifikasi hukum.

Roadmap untuk menutup gap ada di [PRD](PRD.md). Protokol ada di [ARCHITECTURE](docs/ARCHITECTURE.md), batas keamanan di [SECURITY](docs/SECURITY.md), dan tahapan kerja/tes di [TEST_PLAN](docs/TEST_PLAN.md).

Tampilan menggunakan Next.js 16.5.1, React 19, TypeScript, Tailwind CSS 4 dan lucide-react. Tautan desain serta crop referensi tersedia di [docs/DESIGN.md](docs/DESIGN.md).

Tidak ada PDF kuliah atau screenshot penuh/sidebar pribadi di repository. Materi ECC ditautkan pada [SOURCES](docs/SOURCES.md).
