# TrustProof
**Every agreement deserves proof.**

Demo akademik ECC untuk bukti kesepakatan peminjaman barang dua pihak.

> Status 11 Desember 2026: demo lokal dan alur cloud dua akun sudah dijalankan end-to-end pada Supabase project uji. Agreement transaction migration aktif. Ini prototipe akademik, belum audit keamanan dan jangan digunakan untuk perjanjian nyata.

**Deadline akademik:** 17 Desember 2026, 10.00 WIB · demo maksimal 5 menit.

## Deliverable final project

- **Laporan:** [`LAPORAN.md`](LAPORAN.md) dan [PDF siap unduh](output/pdf/LAPORAN.pdf) — latar belakang, skema ECC, desain sistem, analisis keamanan, serta hasil dan batas pengujian. Lengkapi nama kelompok/anggota yang masih berupa placeholder sebelum dikumpulkan.
- **Source code:** [repository publik TrustProof](https://github.com/Arkanzahir/TrustProof).
- **Video demo:** direkam oleh kelompok; deliverable ini belum dibuat. Maksimal 5 menit dan wajib memperlihatkan website serta source code.
- **Panduan demo dan naskah:** [`docs/demo/README.md`](docs/demo/README.md), [naskah umum](docs/demo/NARASI.md), dan [skrip presenter website + dekripsi](docs/demo/SKRIP-WEB-DAN-DEKRIPSI.md).

PDF dibuat dari `LAPORAN.md` menggunakan `python scripts/render-report-pdf.py`; generator memerlukan ReportLab dan font Arial pada Windows. Setelah mengubah laporan, jalankan ulang generator agar PDF tetap sesuai.

## Mulai lokal
Prasyarat: Node.js 20.9 atau lebih baru dan pnpm 11.

```powershell
pnpm install --frozen-lockfile
Copy-Item .env.example .env.local
pnpm dev
```

Buka http://localhost:3000. Demo lokal dapat dijalankan tanpa kredensial cloud. Buat dua identitas sintetis, buat perjanjian, setujui sebagai pemilik lalu peminjam, dan uji proof di menu Verifikasi. Kunci demo berada di IndexedDB browser ini dan proof lokal di localStorage.

### Mengaktifkan akun dan alur cloud

Isi `.env.local` dengan Project URL dan Publishable key Supabase. Untuk route server, tambahkan Secret API key pada `SUPABASE_SERVICE_ROLE_KEY`; key ini hanya boleh berada di server. Variabel `NEXT_PUBLIC_*` boleh berisi URL dan publishable key saja. Setelah mengubah env, mulai ulang dev server.

Pada project Supabase milikmu:

1. Aktifkan provider Email/Password dan tambahkan `http://localhost:3000/auth/callback` sebagai callback URL.
2. Jalankan tiga file SQL di `supabase/migrations/` sesuai urutan nama, masing-masing tepat satu kali pada project baru.
3. Daftar/masuk ke TrustProof, lalu buat dan daftarkan kunci di browser tersebut.
4. Gunakan akun berbeda pada profil browser terpisah untuk menguji lintas pengguna. Bagikan kode akun dan bandingkan kedua fingerprint melalui kanal terpisah sebelum menyetujui.

Panduan lengkap beserta status project uji ada di [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md). Migration di atas sudah diterapkan pada project uji pemilik repo; jangan jalankan ulang di project yang sudah memiliki schema tanpa memeriksa migrasi terlebih dahulu.

Gunakan akun, nama, dan perjanjian sintetis. Private key hanya tersedia pada browser tempat kunci dibuat; kehilangan browser storage berarti akun tidak dapat menandatangani/dekripsi arsip dengan key lama. Password/key recovery belum tersedia.

## Pemeriksaan lokal

```powershell
pnpm exec tsc --noEmit
pnpm lint
pnpm build
pnpm audit --prod
$env:PLAYWRIGHT_BROWSER = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
pnpm test:e2e
```

Tes browser membutuhkan Microsoft Edge terpasang. Dapat mengganti lokasinya melalui `PLAYWRIGHT_BROWSER`. Catatan hasil aktual: [IMPLEMENTATION_LOG](docs/IMPLEMENTATION_LOG.md).

Jalankan `pnpm dev` pada terminal terpisah sebelum `pnpm test:e2e`. Smoke test otomatis menguji demo lokal dan status API tanpa login; uji cloud dua akun dan hasil RLS yang sudah dilakukan dicatat terpisah di implementation log. Tes bukan audit keamanan.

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

Tampilan menggunakan Next.js 16.5.1, React 19, TypeScript, Tailwind CSS 4 dan lucide-react. Tautan desain serta crop referensi tersedia di [docs/DESIGN.md](docs/DESIGN.md) dan galeri [docs/references/design](docs/references/design/README.md).

Tidak ada PDF kuliah atau screenshot penuh/sidebar pribadi di repository. Materi ECC ditautkan pada [SOURCES](docs/SOURCES.md).
