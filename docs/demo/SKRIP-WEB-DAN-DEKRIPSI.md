# Skrip Presenter: Website dan Dekripsi

Panduan ini untuk presenter yang menjelaskan alur website dari sisi peminjam dan proses dekripsi. Target durasi bagian ini **sekitar 1 menit 45 detik** di dalam video kelompok yang totalnya maksimal 5 menit. Gunakan akun, barang, dan ketentuan sintetis.

## Tujuan bagian

Setelah bagian ini, penonton seharusnya paham bahwa:

- perjanjian disimpan di server dalam bentuk terenkripsi;
- browser peminjam membuka ciphertext dengan private key ECDH yang tersimpan di perangkatnya;
- ECDH membentuk rahasia bersama, HKDF menurunkan kunci, dan AES-256-GCM yang mendekripsi serta memeriksa autentikasi ciphertext;
- peminjam membaca isinya sebelum menyetujui dan menandatangani;
- fingerprint membantu membandingkan kunci counterpart, tetapi tidak dengan sendirinya membuktikan identitas sipil.

## Persiapan sebelum rekaman

1. Jalankan aplikasi TrustProof dan siapkan dua profil browser terpisah: pemilik dan peminjam. Pastikan keduanya sudah masuk dan kuncinya sudah terdaftar.
2. Buat contoh perjanjian dengan data sintetis. Pastikan pemilik sudah menandatangani, statusnya masih **menunggu peminjam**, dan undangan masih berlaku.
3. Siapkan fingerprint pemilik yang sudah dibandingkan lewat kanal berbeda, misalnya dengan membacakannya langsung kepada rekan satu kelompok. Jangan menyebut fingerprint yang hanya diperoleh dari link undangan sebagai verifikasi independen.
4. Di profil peminjam, buka link undangan sebelum merekam. Tutup atau potong tampilan address bar saat link/token terlihat. Pastikan browser sudah berada di halaman undangan.
5. Tutup tab yang tidak terkait, notifikasi, email, password manager, dan halaman pengaturan. Jangan tampilkan email pribadi, token undangan, `.env.local`, secret Supabase, browser storage, atau private key.
6. Latih alur sekali tanpa merekam. Pastikan halaman detail menampilkan isi dan status dekripsi. Jika diminta mem-pin fingerprint, lakukan setelah mencocokkan fingerprint dengan catatan kelompok.

## Urutan layar dan naskah lisan

### 0:00–0:15 — Masuk sebagai peminjam

**Aksi layar**

- Tunjukkan TrustProof di profil browser peminjam.
- Jika halaman undangan sudah terbuka, arahkan ke judul halaman. Hindari memperlihatkan token di address bar.

**Ucapkan**

> “Sekarang saya berperan sebagai peminjam. Saya membuka undangan yang ditujukan untuk akun ini. Tautan undangan hanya membantu menemukan perjanjiannya; tautan itu tidak membawa private key atau kunci untuk membuka isi.”

### 0:15–0:30 — Buka undangan

**Aksi layar**

- Klik **“Buka perjanjian”**.
- Tunggu sampai berpindah ke halaman **Kesepakatan peminjaman**. Jika diminta masuk, masuk dengan akun sintetis peminjam; lebih aman melakukan login sebelum mulai merekam.

**Ucapkan**

> “Server memeriksa bahwa undangan ini cocok dengan akun peminjam. Setelah akses diberikan, browser memuat proof dan memeriksa hash payload serta signature yang sudah ada. Isi perjanjiannya tetap berupa ciphertext di server.”

### 0:30–0:55 — Tunjukkan signature dan fingerprint

**Aksi layar**

- Arahkan kursor ke **“Signature pemilik valid”** dan hash **“SHA-256 · Canonical Payload”**.
- Tunjukkan dua fingerprint pemilik, **ECDSA · SIGNING** dan **ECDH · ENCRYPTION**.
- Bandingkan fingerprint dengan catatan yang sudah diperoleh lewat kanal berbeda.
- Jika UI belum menandai fingerprint sebagai tepercaya, klik **“Saya sudah membandingkan; pin fingerprint ini”** hanya setelah hasilnya cocok.

**Ucapkan**

> “Signature pemilik dinyatakan valid untuk payload ini. Saya juga membandingkan fingerprint kunci tanda tangan dan kunci enkripsi pemilik melalui kanal terpisah. Dua kunci ini berbeda fungsi. Mencocokkan fingerprint membantu mendeteksi penggantian kunci, tetapi bukan bukti identitas resmi.”

### 0:55–1:25 — Jelaskan dekripsi dan tunjukkan isi

**Aksi layar**

- Arahkan kursor ke pesan status dekripsi, lalu tunjukkan nama barang, kondisi, periode, dan ketentuan.
- Jangan mengedit isi. Beri waktu agar penonton sempat membaca contoh isi.

**Ucapkan**

> “Dekripsi berlangsung di browser ini menggunakan private key ECDH peminjam yang tersimpan di perangkat, bersama public key ECDH pemilik. Keduanya membentuk rahasia bersama yang sama seperti saat pemilik mengenkripsi. HKDF-SHA-256 menurunkan kunci AES 256-bit, lalu AES-GCM mendekripsi isi dan sekaligus memeriksa tag autentikasinya. Header perjanjian juga diikat sebagai data autentikasi, jadi perubahan pada ciphertext atau konteksnya membuat pemeriksaan gagal. Plaintext ditampilkan di browser agar peminjam dapat membacanya sebelum menyetujui.”

### 1:25–1:45 — Persetujuan dan serah-terima

**Aksi layar**

- Tunjukkan checkbox persetujuan peminjam dan tombol **“Setujui & tanda tangani”**.
- Bila presenter berikutnya menjelaskan ECDSA, berhenti sebelum menekan tombol dan serahkan layar kepadanya. Bila kamu juga menjelaskan tanda tangan, centang hanya setelah membaca isi lalu klik tombol.

**Ucapkan**

> “Peminjam harus membaca isi ini sendiri sebelum menyetujui. Setelah persetujuan, browser membuat signature ECDSA atas payload kanonis yang sama dengan yang ditandatangani pemilik. Bagian berikutnya akan menunjukkan bagaimana signature kedua diverifikasi.”

## Penjelasan teknis untuk menunjuk source code

Jika tim meminta kamu menunjukkan kode, buka [`src/lib/crypto.ts`](../../src/lib/crypto.ts), lalu cari fungsi `decryptAs`. Tunjukkan secara berurutan:

1. private key ECDH lokal diambil dari penyimpanan perangkat;
2. public key counterpart diimpor dan `crypto.subtle.deriveBits` membentuk rahasia ECDH 256-bit;
3. `HKDF` dengan SHA-256, salt, dan konteks protokol menurunkan key AES-GCM;
4. `crypto.subtle.decrypt` menerima IV, header sebagai `additionalData`, dan tag 128-bit;
5. hasil dekripsi dikembalikan sebagai plaintext ke browser.

Kalimat ringkas saat menunjuk kode:

> “Di `decryptAs`, private key ECDH tidak diekspor. Browser menghitung secret bersama, menurunkan key dengan HKDF, lalu meminta Web Crypto mendekripsi dengan AES-GCM. Kalau ciphertext atau tag berubah, operasi dekripsi gagal.”

Jangan menyebut ECDH sebagai algoritma enkripsi dokumen. ECDH adalah kesepakatan kunci; AES-GCM adalah algoritma yang mengenkripsi dan mendekripsi isi.

## Rumus yang dapat dijelaskan bila ditanya

Misalkan pemilik memiliki private scalar `a` dan public key `A = aG`, sedangkan peminjam memiliki private scalar `b` dan public key `B = bG`. Pemilik menghitung `aB`, peminjam menghitung `bA`, dan keduanya mendapatkan `abG` yang sama. Nilai ini tidak langsung dipakai sebagai AES key; HKDF menurunkan key AES dari secret tersebut.

Pasangan ECDSA berbeda dari pasangan ECDH. ECDSA menandatangani dan memverifikasi integritas/persetujuan atas payload. ECDH bersama HKDF/AES-GCM melindungi kerahasiaan isi. Private keys tidak dikirim ke server; kehilangan browser storage berarti key lama tidak bisa dipulihkan oleh aplikasi.

## Jika ada masalah saat demo

| Yang terlihat | Yang dilakukan dan diucapkan |
|---|---|
| Status bilang fingerprint counterpart belum dipin | Cocokkan fingerprint dengan catatan kanal terpisah, lalu pin. Jangan asal klik jika belum dicocokkan. |
| Isi berstatus terkunci atau gagal didekripsi | Jangan mengklaim dekripsi berhasil. Pastikan akun dan profil browser peminjam benar serta key terdaftar. Jika masih gagal, pindah ke proof demo lokal yang sudah diuji dan jelaskan dengan jelas bahwa itu mode lokal. |
| Link undangan kedaluwarsa atau salah akun | Hentikan langkah itu; gunakan undangan sintetis valid yang sudah disiapkan. Jangan merekam token baru di layar. |
| Waktu hampir habis | Prioritaskan tunjukkan fingerprint, status dekripsi, dan beberapa field isi. Penjelasan rumus dapat dipersingkat menjadi satu kalimat. |

Jangan menyamakan demo lokal dua identitas pada satu browser dengan alur cloud dua akun. Gunakan mode yang benar-benar sedang terlihat di layar.

## Jawaban singkat bila ditanya dosen

**“Apakah server bisa membaca perjanjiannya?”**  
Isi disimpan sebagai ciphertext dan browser pemegang key yang mendekripsinya. Metadata peserta dan status masih dapat terlihat di server.

**“Kalau ciphertext diubah?”**  
AES-GCM memeriksa tag autentikasi saat dekripsi; perubahan ciphertext atau data autentikasi akan membuat dekripsi gagal. Signature dan hash juga diperiksa terpisah oleh verifier.

**“Apakah ini membuktikan siapa orangnya?”**  
Tidak. Signature membuktikan penguasaan private key yang terkait dengan public key. Fingerprint perlu dibandingkan melalui kanal terpisah; aplikasi ini bukan KYC atau sertifikasi hukum.

**“Apa bedanya kunci ECDSA dan ECDH?”**  
ECDSA dipakai untuk tanda tangan. ECDH dipakai bersama HKDF/AES-GCM untuk membentuk dan memakai kunci enkripsi. TrustProof membuat pasangan key yang terpisah.

**“Kalau private key hilang?”**  
Login tidak memulihkan private key. Prototipe belum menyediakan recovery key, sehingga key lama yang hilang tidak bisa dipakai lagi untuk membuka arsip.

## Checklist tepat sebelum merekam

- [ ] Profil yang terlihat adalah profil peminjam.
- [ ] Undangan valid dan perjanjian masih menunggu peminjam.
- [ ] Fingerprint sudah dibandingkan lewat kanal terpisah.
- [ ] Status dekripsi sukses dan field perjanjian terlihat.
- [ ] Nama, email, token, secret, dan notifikasi pribadi tidak masuk frame.
- [ ] Naskah dibawakan jelas; total video kelompok tetap di bawah lima menit.
