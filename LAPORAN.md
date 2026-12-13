# Laporan Final Project Kriptografi

## TrustProof: Perjanjian Peminjaman Digital dengan ECDSA dan ECDH

**Mata kuliah:** Kriptografi — Final Project Elliptic Curve Cryptography (ECC)  
**Kelompok:** [isi nama kelompok]  
**Anggota:** [isi nama dan NRP seluruh anggota]  
**Repository source code:** [github.com/Arkanzahir/TrustProof](https://github.com/Arkanzahir/TrustProof)  
**Tanggal laporan:** 13 Desember 2026  
**Batas pengumpulan:** 17 Desember 2026, pukul 10.00 WIB

> Lengkapi identitas kelompok dan anggota sebelum pengumpulan. Repository ini berisi source code dan dokumen; aplikasi belum dipasang pada alamat hosting publik.

## Abstrak

TrustProof adalah prototipe web untuk membuat bukti kesepakatan peminjaman barang antara pemilik dan peminjam. Proyek ini menerapkan ECC dengan dua tujuan berbeda: ECDSA P-256 untuk menandatangani payload dan mengautentikasi kepemilikan kunci, serta ECDH P-256 untuk membentuk rahasia bersama yang kemudian diproses dengan HKDF-SHA-256 dan AES-256-GCM untuk mengenkripsi isi perjanjian. Payload dibuat dalam bentuk JSON kanonis agar kedua pihak menandatangani byte yang sama. Private key dibuat dan digunakan di browser.

Implementasi mencakup demo lokal, akun cloud Supabase, undangan yang terikat ke akun peminjam, ekspor proof JSON, verifier lokal, dan uji perubahan data. Smoke test otomatis dan happy path cloud dua akun telah berhasil. Beberapa uji adversarial dan matriks keamanan database masih belum lengkap; hasil proyek ini adalah prototipe akademik dan bukan audit keamanan atau sertifikasi tanda tangan hukum.

## 1. Latar Belakang dan Tujuan

Kesepakatan peminjaman barang sering tersimpan dalam percakapan yang sulit dijadikan bukti versi akhir. Para pihak perlu memastikan bahwa isi yang dilihat peminjam sama dengan isi yang disetujui pemilik, serta perubahan setelah persetujuan dapat diketahui.

Tujuan proyek ini adalah:

1. menerapkan konsep ECC pada proses tanda tangan dan pertukaran kunci;
2. mengenkripsi isi perjanjian di browser sebelum dikirim ke server;
3. meminta dua pihak menandatangani payload kanonis yang sama;
4. menyediakan proof yang dapat diverifikasi tanpa mempercayai tampilan dashboard; dan
5. menguji manipulasi payload, otorisasi, serta batas keamanan prototipe.

Ruang lingkup dibatasi pada satu jenis perjanjian, yaitu peminjaman barang oleh dua akun. Aplikasi tidak memverifikasi identitas sipil, kondisi fisik barang, kebenaran pernyataan, waktu tersertifikasi, atau keabsahan hukum dokumen.

## 2. Dasar Teori ECC

### 2.1 Grup kurva eliptik

Materi ECC Bagian 1 menjelaskan struktur grup dan medan sebagai dasar operasi ECC [1]. Materi Bagian 2 membahas kurva eliptik, penjumlahan titik, perkalian skalar, pasangan kunci, serta ECDH [2]. Secara ringkas, parameter kurva berbentuk:

`y² ≡ x³ + ax + b (mod p)`

Titik-titik pada kurva bersama operasi penjumlahan titik membentuk grup. Operasi perkalian skalar ditulis `Q = dG`, dengan `G` titik basis, `d` skalar privat, dan `Q` titik publik. Menghitung `Q` dari `d` dan `G` dapat dilakukan secara efisien; memperoleh `d` dari `Q` dan `G` menjadi masalah logaritma diskret kurva eliptik.

### 2.2 ECDH untuk pembentukan rahasia

Pihak A memilih skalar privat `a` dan mengirim titik publik `P_A = aG`. Pihak B memilih `b` dan mengirim `P_B = bG`. Keduanya menghitung:

`K = aP_B = a(bG) = abG = b(aG) = bP_A`

Kedua pihak mendapatkan rahasia bersama yang sama tanpa mengirim skalar privat. Aplikasi memakai ECDH P-256 melalui Web Crypto API. Rahasia hasil ECDH tidak dipakai langsung sebagai kunci AES; HKDF-SHA-256 menurunkan kunci AES-256-GCM dengan salt dan konteks protokol.

### 2.3 ECDSA untuk tanda tangan

Setiap pengguna mempunyai pasangan kunci ECDSA P-256 tersendiri. Private key menandatangani byte payload; public key memverifikasi signature. TrustProof menggunakan SHA-256 melalui Web Crypto API dan format signature raw P-1363 sepanjang 64 byte untuk P-256.

Rincian ECDSA, challenge-response pada aplikasi web, HKDF, AES-GCM, canonical JSON, dan desain invitation merupakan materi pengembangan tambahan. Dua PDF ECC kuliah menjadi dasar matematika ECC dan ECDH; keduanya tidak dianggap sebagai spesifikasi lengkap implementasi protokol web ini.

## 3. Desain dan Implementasi Sistem

### 3.1 Komponen

- **Browser:** Next.js, TypeScript, Tailwind CSS, dan Web Crypto API. Membuat serta menyimpan private key nonextractable di IndexedDB, menyusun payload, mengenkripsi, menandatangani, dan memverifikasi proof.
- **Supabase Auth:** mengelola sesi akun email/password untuk demo cloud.
- **Next.js API:** memvalidasi sesi, public key, signature, challenge, dan otorisasi peserta. API tidak mendekripsi isi perjanjian.
- **Supabase Postgres:** menyimpan profil pseudonim, public key, payload terenkripsi, signature, undangan, dan status perjanjian dengan kebijakan RLS.
- **Verifier lokal:** menghitung hash dan memverifikasi signature dari proof JSON tanpa mengambil keputusan dari status database.

### 3.2 Format payload dan alur peminjaman

Field header mengikat ID perjanjian, versi, peran, identitas akun, dan snapshot public key. Isi berupa nama barang, kondisi, waktu peminjaman, dan ketentuan dienkripsi di browser. JSON kanonis RFC 8785/UTF-8 menghasilkan byte konsisten untuk hash SHA-256 dan signature.

1. Pemilik mencari peminjam menggunakan kode akun dan membandingkan fingerprint signing serta encryption melalui kanal lain.
2. Browser pemilik mengenkripsi isi untuk pasangan ECDH pihak-pihak, memeriksa preview hasil dekripsi, meminta persetujuan, lalu menandatangani payload.
3. Server menerbitkan challenge sekali pakai yang terikat ke user, sesi, aksi, dan hash request. Browser membuktikan kepemilikan signing key.
4. Transaksi server menyimpan versi terenkripsi, signature pemilik, hash token undangan, dan status menunggu peminjam.
5. Peminjam masuk dengan akun target, membuka undangan, membandingkan fingerprint, mendekripsi dan membaca isi, lalu memberikan persetujuan eksplisit.
6. Peminjam menandatangani payload kanonis yang sama. Server memverifikasi challenge dan signature, lalu mengubah status menjadi selesai.
7. Proof JSON dapat diekspor dan diperiksa secara lokal. Pengubahan payload/ciphertext menyebabkan pemeriksaan gagal.

### 3.3 Enkripsi hybrid

ECDH membentuk material rahasia bersama; HKDF-SHA-256 menurunkan kunci simetris 256-bit. Isi dienkripsi menggunakan AES-GCM dengan IV 12 byte, salt HKDF acak 32 byte, tag autentikasi 128-bit, dan data tambahan yang mengikat konteks/header. Kombinasi ini memakai ECC untuk kesepakatan kunci dan cipher simetris untuk isi dokumen; ECDH sendiri bukan algoritma enkripsi dokumen.

## 4. Analisis Keamanan

| Ancaman | Pengendalian pada prototipe | Batas yang diketahui |
|---|---|---|
| Isi diubah setelah disetujui | Hash kanonis dan signature kedua pihak atas payload yang sama; verifier menguji signature | Tidak membuktikan isi awal benar atau barang benar-benar diserahkan |
| Server/database membaca ketentuan | Isi dienkripsi di browser; server menyimpan ciphertext | Metadata seperti peserta, waktu, dan ukuran masih dapat bocor |
| Penyerang mengirim signature dengan akun korban | Challenge sekali pakai dan proof-of-possession signing key pada endpoint sensitif | Uji replay dan seluruh kondisi race belum lengkap |
| Undangan dipakai akun lain | Token acak disimpan dalam hash dan target user; token URL diletakkan di fragment | Uji wrong-account, expired, dan replay masih perlu dilengkapi |
| Penggantian public key | Snapshot key dalam payload, validasi registry, dan fingerprint pin | Kepercayaan fingerprint masih memerlukan kanal pembanding eksternal |
| Akses langsung ke tabel/API | RLS, server-only RPC, validasi sesi dan participant; cek RLS terpilih lulus | Belum seluruh policy/grant diuji dalam matriks anon/A/B/C |
| Kehilangan perangkat | Private key nonextractable dan penjelasan key lokal | Tidak ada pemulihan private key; data lama dapat tidak bisa ditandatangani/dekripsi |
| Browser atau JavaScript aplikasi dikompromikan | Crypto berjalan pada browser dan private key tidak dikirim ke server | XSS, ekstensi berbahaya, supply chain, atau server yang mengirim JavaScript jahat dapat mengganggu pengguna |
| Salah mengartikan bukti | UI menjelaskan bahwa proof bukan trusted timestamp/PDF tersertifikasi | Bukan sertifikasi CA, identitas legal, atau nasihat hukum |

### 4.1 Model kepercayaan

Tanda tangan menunjukkan bahwa pihak yang menguasai private key terkait menandatangani byte payload tertentu. Itu tidak otomatis membuktikan siapa pemegang kunci di dunia nyata. Verifikasi matematis, status akun, dan kepercayaan identitas adalah hasil berbeda. Aplikasi belum melalui audit keamanan independen.

## 5. Hasil Pengujian

### 5.1 Pemeriksaan otomatis

Pada 11 Desember 2026, pemeriksaan berikut lulus pada environment pengembangan:

- `pnpm exec tsc --noEmit` — lulus.
- `pnpm lint` — lulus.
- `pnpm build` — lulus.
- `pnpm audit --prod` — tidak menemukan advisory dependency produksi pada saat pemeriksaan.
- `pnpm test:e2e` — lulus untuk dua identitas demo satu browser, persetujuan pemilik/peminjam, enkripsi/dekripsi, dua signature, ekspor/impor proof, verifikasi lokal, perubahan ciphertext, penolakan private field JWK, viewport mobile 390 px, dan tidak ada uncaught browser error.

### 5.2 Pemeriksaan cloud dan akses

Happy path cloud diuji memakai dua akun sintetis dalam dua browser context terpisah. Kedua akun login dan mendaftarkan key melalui challenge; pemilik membuat dan menandatangani perjanjian; peminjam menerima undangan target, mendekripsi, meninjau, dan menandatangani. Status database mencapai `completed`. Akun dan baris data uji dihapus setelah pengujian.

Cek RLS terpilih mengonfirmasi bahwa A/B dapat membaca agreement/version sebagai peserta, C dan anonymous tidak memperoleh row tersebut, authenticated tidak dapat membaca invitation/challenge, direct insert agreement ditolak, dan RPC consume invitation tidak dapat dipanggil role authenticated. Ini bukan matriks RLS penuh.

### 5.3 Pengujian yang belum selesai

- matriks penuh hak akses anon/A/B/C pada seluruh tabel, operasi, dan RPC;
- wrong-account/expired/replayed invitation dan replay challenge termasuk request paralel;
- verifikasi independen atas proof hasil export dari cloud;
- pengujian lintas browser/device dan alur kehilangan/revokasi key;
- pengukuran demo menggunakan stopwatch dan latihan final maksimal 5 menit;
- audit keamanan independen dan deployment hosting publik.

Hasil aktual dan rincian perintah tercatat di [`docs/IMPLEMENTATION_LOG.md`](docs/IMPLEMENTATION_LOG.md) dan [`docs/TEST_PLAN.md`](docs/TEST_PLAN.md). Jangan menganggap daftar rencana pengujian sebagai hasil yang sudah lulus.

Video demo merupakan deliverable kelompok dan **belum dibuat**. Panduan perekaman [`docs/demo/README.md`](docs/demo/README.md) meminta video menampilkan aplikasi yang berjalan dan file source code, dengan durasi maksimal lima menit. Naskah penjelasan ada di [`docs/demo/NARASI.md`](docs/demo/NARASI.md). Latihan final menggunakan stopwatch masih perlu dilakukan.

## 6. Pemetaan ke Komponen Penilaian

| Komponen pada instruksi | Bobot | Bukti dalam project |
|---|---:|---|
| Ketepatan penerapan ECC | 25% | ECDSA P-256 untuk signature/challenge, ECDH P-256 untuk rahasia bersama; penggunaan dan batasnya dijelaskan pada Bagian 2–3. |
| Implementasi dan demo | 25% | Source code Next.js/Web Crypto/Supabase di [repository publik](https://github.com/Arkanzahir/TrustProof); video website+code maksimal lima menit akan dibuat oleh kelompok. |
| Analisis keamanan dan pengujian | 25% | Threat analysis pada Bagian 4, automated tests, cloud happy path dua akun, dan targeted RLS checks; gap pengujian ditulis pada Bagian 5. |
| Laporan dan presentasi melalui video | 25% | Laporan ini sudah disiapkan; video penjelasan oleh kelompok masih pending. |

## 7. Kesimpulan

TrustProof memperagakan dua penggunaan ECC yang berbeda dalam satu aplikasi: ECDSA untuk tanda tangan/autentikasi public key dan ECDH untuk pembentukan rahasia enkripsi. Pengujian lokal dan happy path cloud dua akun berhasil. Namun, status ini belum berarti seluruh release gate selesai. Verifikasi RLS dan adversarial perlu diperluas; aplikasi tetap prototipe akademik, bergantung pada keamanan browser, dan belum sesuai untuk perjanjian nyata.

## Referensi

1. Rinaldi Munir, [Elliptic Curve Cryptography (ECC), Bagian 1, IF4020 Kriptografi 2025](https://informatika.stei.itb.ac.id/~rinaldi.munir/Kriptografi/2025-2026/24-ECC-Bagian1-2025.pdf). Dasar grup dan medan.
2. Rinaldi Munir, [Elliptic Curve Cryptography (ECC), Bagian 2, IF4020 Kriptografi 2025](https://informatika.stei.itb.ac.id/~rinaldi.munir/Kriptografi/2025-2026/25-ECC-Bagian2-2025.pdf). Dasar kurva, perkalian titik, pasangan kunci dan ECDH; khususnya slide 38–42.
3. W3C, [Web Cryptography API](https://www.w3.org/TR/WebCrypto/).
4. RFC 8785, [JSON Canonicalization Scheme (JCS)](https://www.rfc-editor.org/rfc/rfc8785).
5. RFC 5869, [HMAC-based Extract-and-Expand Key Derivation Function (HKDF)](https://www.rfc-editor.org/rfc/rfc5869).
6. RFC 7638, [JSON Web Key (JWK) Thumbprint](https://www.rfc-editor.org/rfc/rfc7638).
7. Supabase, [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security).

Pemetaan materi kuliah dan materi tambahan juga tersedia di [`docs/SOURCES.md`](docs/SOURCES.md).
