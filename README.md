# TrustProof
**Every agreement deserves proof.**

Demo akademik ECC untuk bukti kesepakatan peminjaman barang dua pihak.

> Status 10 Desember 2026: demo lokal interaktif tersedia; project Supabase Free sudah dibuat dan URL-nya tersimpan lokal. Halaman Auth, onboarding kunci dan endpoint proof-of-possession sudah disiapkan; Publishable key dan server secret belum diisi, sehingga koneksi serta seluruh alur cloud belum berjalan. Jangan gunakan untuk perjanjian nyata.

**Deadline akademik:** 17 Desember 2026, 10.00 WIB · demo maksimal 5 menit.

## Jalankan
Node.js 20.9+ dan pnpm 10/11.

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

Buka http://localhost:3000. Buat dua identitas demo; buat perjanjian, lalu tanda tangani sebagai peminjam. Kunci berada pada IndexedDB browser ini, sedangkan proof terenkripsi disimpan pada localStorage browser ini. Browser/profil lain memulai dari data lokalnya sendiri.

Project URL sudah berada di `.env.local` (file ini diabaikan Git). Untuk mengaktifkan login/daftar dan registrasi kunci, isi `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dan `SUPABASE_SERVICE_ROLE_KEY` dari dashboard project, lalu mulai ulang Next.js. Jangan bagikan atau commit server key. Setup dan batas fitur cloud ada di [SUPABASE_SETUP](docs/SUPABASE_SETUP.md). Agreement demo masih lokal.

Gunakan dua identitas sintetis; ini demo satu perangkat, bukan akun cloud/multi-perangkat. Hapus data situs hanya bila siap kehilangan private key lokal. Password/key recovery belum tersedia.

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

## Fitur demo
- ECDSA P-256/SHA-256 untuk challenge yang benar-benar ditandatangani pada payload sama oleh dua identitas.
- Kunci ECDSA dan ECDH berbeda; kunci privat nonextractable disimpan di IndexedDB.
- ECDH P-256, HKDF-SHA256, AES-256-GCM dengan salt/IV baru dan AAD header.
- Canonical JSON RFC 8785; ekspor proof dan verifikasi signature secara lokal tanpa login/API.
- Inspector hanya menampilkan metadata dan kunci publik.
- Tes perubahan ciphertext, ekspor/impor proof, dan layout ponsel.
- Print menghasilkan representasi untuk dibaca, bukan PDF PAdES.

## Batas yang belum selesai
Supabase Auth, akun jarak jauh, penyimpanan Postgres bersama, autentikasi public-key challenge pada server, invitation lintas perangkat dan recovery belum tersedia. Rancangan migrasi RLS ada di [SUPABASE_SETUP](docs/SUPABASE_SETUP.md), tetapi belum dijalankan atau diuji. Karena itu dua identitas dalam demo lokal bisa dijalankan pada browser yang sama. Jangan menganggap status akun, timestamp receipt atau fingerprint sebagai verifikasi identitas dunia nyata.

Roadmap untuk menutup gap ada di [PRD](PRD.md). Protokol ada di [ARCHITECTURE](docs/ARCHITECTURE.md), batas keamanan di [SECURITY](docs/SECURITY.md), dan tahapan kerja/tes di [TEST_PLAN](docs/TEST_PLAN.md).

`@supabase/ssr` dan `@supabase/supabase-js` sudah tercantum sebagai dependensi, tetapi integrasi belum aktif. Belum ada proyek Supabase yang dikonfigurasi dalam environment ini. Jangan menambah service-role key ke browser atau repository.

Tampilan menggunakan Next.js 16.5.1, React 19, TypeScript, Tailwind CSS 4 dan lucide-react. Tautan desain serta crop referensi tersedia di [docs/DESIGN.md](docs/DESIGN.md).

Tidak ada PDF kuliah atau screenshot penuh/sidebar pribadi di repository. Materi ECC ditautkan pada [SOURCES](docs/SOURCES.md).
