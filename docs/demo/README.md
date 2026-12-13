# Panduan perekaman demo TrustProof

Video demo adalah deliverable kelompok dan belum direkam untuk pengumpulan. Tugas meminta demo **website dan source code** melalui video berdurasi maksimal lima menit. Gunakan panduan ini untuk merekam walkthrough sendiri.

Kalau pembagian tugasmu adalah presenter **website dan dekripsi**, gunakan [skrip lengkap presenter web dan dekripsi](SKRIP-WEB-DAN-DEKRIPSI.md), termasuk urutan klik, naskah per waktu, penjelasan teknis, dan jawaban tanya jawab.

## Persiapan sebelum merekam

- Jalankan aplikasi dari repo TrustProof di `http://localhost:3000`.
- Siapkan dua akun cloud di dua profil browser dan pastikan kedua key sudah terdaftar. Siapkan kode akun peminjam serta fingerprint yang sudah dibandingkan melalui kanal terpisah.
- Buka VS Code pada repository publik TrustProof. Jangan buka `.env.local`, browser storage, private keys, Supabase secret, atau email pribadi.
- Tutup notifikasi browser dan pastikan jendela cukup lebar agar tombol/teks terbaca.
- Siapkan data perjanjian sintetis dan uji semua langkah sebelum mulai timer.

Jika koneksi cloud gagal, gunakan menu Perjanjian untuk walkthrough lokal dua identitas. Sebutkan jelas bahwa fallback ini satu browser dan tunjukkan pengujian cloud dua akun lewat bukti yang sudah dicatat di implementation log; jangan menyamakan dua mode tersebut.

## Rundown yang mencakup web dan kode (maksimal 5 menit)

| Waktu | Yang direkam | Penjelasan singkat |
|---|---|---|
| 0:00–0:20 | Judul project dan halaman TrustProof | Masalah yang diselesaikan: menjaga isi kesepakatan dan bukti persetujuan dua pihak. Sebut bahwa ini prototipe akademik. |
| 0:20–1:00 | Dashboard cloud; tunjukkan dua profil/akun | Akun berbeda, kode akun, dan fingerprint publik. Jangan tampilkan email/password. |
| 1:00–2:00 | Pemilik membuat perjanjian, membaca preview, lalu tanda tangan | Jelaskan isi dienkripsi di browser dan pemilik menandatangani payload versi final. |
| 2:00–2:45 | Peminjam membuka undangan di profil lain, mendekripsi, membaca, lalu tanda tangan | Tunjukkan persetujuan peminjam eksplisit dan status dua signature. |
| 2:45–3:20 | Ekspor proof, menu Verifikasi, uji perubahan salinan | Tunjukkan hasil valid 2/2 lalu perubahan yang ditolak. Jangan mengubah proof asli. |
| 3:20–4:30 | VS Code: `src/lib/crypto.ts` sekitar baris 77–130 | Tunjukkan pembuatan pasangan key terpisah, `subtle.sign`, ECDH, HKDF, AES-GCM, dan verifier. |
| 4:30–5:00 | VS Code: freeze/sign API dan SQL transaction migration | Tunjukkan validasi signature/challenge di server serta transaksi dan hak execute server-only. Tutup dengan batas prototipe. |

Tampilkan layar, bukan hanya slide atau output terminal. Perbesar font editor sampai potongan kode terbaca. Jika perlu memangkas waktu, prioritaskan web flow, proof verification, lalu satu layar kode crypto dan satu layar validasi server. Jangan lewat 5:00.

## File kode yang disarankan untuk ditampilkan

- [`src/lib/crypto.ts`](../../src/lib/crypto.ts): key generation (`createPerson` sekitar baris 77), ECDSA (`sign` sekitar baris 88), ECDH/HKDF/AES-GCM (`encryptForPublic` sekitar baris 99 dan `decryptAs` sekitar baris 113), verifier (`verifyProof` sekitar baris 131).
- [`src/app/api/agreements/freeze/route.ts`](../../src/app/api/agreements/freeze/route.ts): validasi payload, signature, challenge, lalu panggil transaksi server.
- [`src/app/api/agreements/%5Bid%5D/sign/route.ts`](<../../src/app/api/agreements/[id]/sign/route.ts>): validasi signature peminjam dan status sebelum transaksi.
- [`supabase/migrations/202612110002_agreement_transactions.sql`](../../supabase/migrations/202612110002_agreement_transactions.sql): operasi freeze/sign/consume atomik serta hak execute server-only.

## Sebelum mengunggah video

- Pastikan durasi player di bawah 5 menit dan penjelasan dapat didengar/dibaca.
- Gunakan akun/nama/data sintetis saja; jangan tampilkan token undangan atau secret environment.
- Tampilkan website yang benar-benar berjalan dan potongan kode dari repository yang sama.
- Periksa teks/nama tab/notifikasi pribadi di seluruh frame.
- Catat format dan nama berkas final di README setelah kelompok membuat videonya.
