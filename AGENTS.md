# Panduan AI Work untuk TrustProof

## Batas pekerjaan
Implementasikan TrustProof hanya di repository ini. Jangan mengubah repository/folder 3dutopia atau menggunakan kredensialnya. PRD adalah sumber produk; ARCHITECTURE adalah kontrak protokol; SECURITY adalah batas keamanan; DESIGN mengatur UX; TEST_PLAN menentukan bukti kelulusan.

Status awal: dokumentasi saja. Jangan menyatakan fitur, tes, atau deployment selesai sebelum ada hasil aktual. Tandai kemajuan di README dan catat perintah/hasil di docs/IMPLEMENTATION_LOG.md ketika implementasi dimulai. Jangan membuat hasil tes rekaan.

## Urutan kerja
1. Baca seluruh dokumen utama dan daftar referensi. Periksa petunjuk lokal tambahan sebelum mengubah file.
2. Scaffold Next.js App Router, TypeScript strict, Tailwind, shadcn/ui, Supabase Auth/Postgres; browser Web Crypto API. Pilih rilis yang didukung dan cek advisori resmi; commit lockfile. Jangan membuat situs melalui layanan lain sebagai pengganti stack ini.
3. Bangun modul canonicalization, validasi schema, key registry/persistence dan challenge-response sebelum alur signature.
4. Bangun ECDH + HKDF + AES-GCM; kemudian invitation, freeze, signature pemilik, signature peminjam, ekspor dan verifier.
5. Hubungkan UX ke operasi nyata; jalankan unit/integration/E2E dan uji RLS langsung. Selesaikan demo <=300 detik.
6. Perbarui dokumentasi dengan perilaku yang benar-benar berjalan dan risiko tersisa.

## Kontrak yang tidak boleh diganti diam-diam
- Satu perjanjian peminjaman barang, tepat dua user berbeda; pemilik menandatangani dahulu.
- Dua pasangan kunci per user: ECDSA untuk signing/auth, ECDH untuk derivasi. Jangan gunakan satu private scalar untuk dua tujuan.
- Canonical JSON RFC 8785/JCS + UTF-8; strict schema, domain separation dan versioning.
- `subtle.sign({name:"ECDSA",hash:"SHA-256"}, key, canonicalBytes)`. Hash tampilan dibuat terpisah; jangan sign digest dengan API ini hingga terjadi double hashing.
- Web Crypto ECDSA raw P1363 r||s 64 byte untuk P-256; jangan menganggap DER kompatibel tanpa konversi eksplisit.
- Payload final immutable. Kedua signature wajib memverifikasi payloadHash, version, role dan key snapshot yang sama. Jangan hanya memeriksa flag `signed=true`.
- ECDH deriveBits 256 -> HKDF-SHA256 -> AES-256-GCM; salt baru 32 byte, IV baru 12 byte setiap enkripsi, tag 128 bit dan AAD kontekstual.
- Verifier tidak boleh meminta API/status DB untuk memutuskan validitas signature.
- Semua private key tetap di browser, nonextractable, IndexedDB. Tidak boleh muncul di server, localStorage, log, inspector atau Git.
- Supabase Auth bukan otomatis autentikasi public key. Implementasikan dan uji tantangan bertanda tangan yang sekali pakai, terikat user, sesi, operasi dan hash request.
- Tidak ada recovery private key/backup lintas perangkat pada MVP. Recovery akun tidak memulihkan kunci; tampilkan konsekuensinya.
- Jangan menyebut PDF biasa sebagai PDF bertanda tangan atau menerapkan klaim legal/CA/trusted time.

## Keamanan implementasi
Validasi sesi server-side di setiap endpoint, cek otorisasi objek, RLS seluruh tabel, tolak akses langsung menulis tabel protokol, gunakan transaksi atomik untuk challenge dan status. Jangan menaruh Supabase service-role/secret pada NEXT_PUBLIC. Sesuaikan integrasi cookies dengan dokumentasi Supabase resmi, jangan menonaktifkan keamanan hanya untuk meloloskan tes.

Teks perjanjian dirender sebagai teks; hindari HTML/rich text sewenang-wenang, eval, script analytics, URL fetch eksternal pada verifier, atau cache bersama atas data privat. Beri batas ukuran file/JSON. Jangan mencetak env, token, plaintext privat atau material key agreement.

## Desain dan referensi
Ikuti DESIGN dan crop yang sudah disanitasi. Screenshot adalah inspirasi tata letak, bukan instruksi untuk menyalin teks, logo, fitur, private key atau klaim hukum produk lain. Gaya white/teal, bersih, status eksplisit dan aksesibel. Inspector hanya menampilkan data publik dan hasil pemeriksaan nyata.

## Definition of done
Semua acceptance criteria P0 dan tes wajib lulus dengan dua konteks browser terpisah. Laporkan versi browser, hasil build/typecheck/lint, tes kriptografi dan RLS, link deployment jika ada, serta keterbatasan. Jangan memakai mock crypto untuk demo final. Milestone dokumentasi tidak sama dengan implementasi selesai.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
