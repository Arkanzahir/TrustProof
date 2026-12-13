# Naskah penjelasan demo TrustProof

Gunakan naskah ini sebagai penjelasan saat kelompok merekam website dan source code. Video final belum dibuat; atur tempo supaya durasi keseluruhan kurang dari lima menit.

**Pembuka**  
TrustProof adalah prototipe kesepakatan peminjaman barang. Fokus proyek ini adalah penggunaan ECC untuk tanda tangan digital dan pertukaran kunci.

**Pembuatan identitas**  
Setiap pihak memiliki pasangan kunci ECDSA untuk tanda tangan dan pasangan ECDH yang berbeda untuk pembentukan rahasia bersama. Private key dibuat dan tetap di browser.

**Perjanjian dan tanda tangan**  
Pemilik mengisi barang, kondisi, tanggal, dan ketentuan; ia membaca preview sebelum menyetujui. Isi JSON dikanonisasi agar kedua pihak menandatangani byte payload yang sama. ECDSA P-256 dengan SHA-256 menghasilkan signature yang dapat diverifikasi memakai public key.

**Enkripsi**  
ECDH menghasilkan rahasia bersama dari private key satu pihak dan public key pasangannya. HKDF-SHA-256 menurunkan kunci AES-256-GCM. Isi perjanjian dienkripsi di browser; ECDH sendiri bukan cipher untuk dokumen.

**Persetujuan peminjam**  
Peminjam meninjau isi yang didekripsi sebelum memberi signature kedua. Status selesai baru ditampilkan setelah dua signature valid.

**Verifikasi dan manipulasi**  
Proof JSON bisa diuji lokal. Saat salinan diubah, hash atau signature tidak cocok sehingga verifier menolak. Inspector menampilkan hash, public key, signature, dan metadata enkripsi, tanpa private key.

**Potongan source code**  
Di `src/lib/crypto.ts`, tunjukkan bahwa Web Crypto membuat key ECDSA dan ECDH yang terpisah. Fungsi `sign` menggunakan ECDSA P-256/SHA-256. Fungsi enkripsi membentuk rahasia dengan ECDH, menurunkan key melalui HKDF-SHA-256, lalu mengenkripsi memakai AES-256-GCM. Server tidak menerima private key atau plaintext.

Lanjut ke route freeze/sign untuk menunjukkan server memeriksa sesi, public key, signature payload dan signature challenge sebelum mengubah state. SQL migration menjaga mutasi transaksi dan membatasi eksekusi RPC sensitif ke server. Jelaskan bahwa ini kontrol prototipe yang masih memerlukan matriks pengujian lengkap.

**Penutup**  
Rekaman ini menggunakan dua identitas pada satu browser. Uji cloud dua akun dilakukan terpisah. Signature membuktikan penguasaan key atas payload, bukan identitas sipil atau kebenaran kondisi barang. Proyek ini bukan sertifikasi hukum dan belum diaudit secara independen.
