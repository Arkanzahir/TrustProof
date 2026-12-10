# PRD — TrustProof

Versi 1.0 · diperbarui 11 Desember 2026 · Bahasa antarmuka utama: Indonesia.
Status 11 Desember 2026: local demo dan cloud account/agreement flow tersedia. Tiga migrations Supabase aktif. Happy path dua akun (Auth, signed key registration, encrypted agreement, invitation, two signatures, completed state) telah dijalankan dengan data sintetis dalam browser contexts terpisah dan dibersihkan sesudahnya. Sebagian cek RLS langsung lulus; matriks lengkap, wrong-account/replay/expiry adversarial checks, independent verification atas cloud export, latihan lima menit, dan audit keamanan masih pending. **P0 penuh dan Definition of Done belum terpenuhi.**
Deadline mutlak: **17 Desember 2026, 10.00 WIB / 03.00 UTC**. Demo maksimal **5 menit**.

## 1. Masalah dan tujuan
Peminjaman laptop, kamera atau proyektor antar mahasiswa sering hanya dicatat lewat percakapan. Pihak-pihak sulit membandingkan versi ketentuan, kondisi awal dan tanggal pengembalian yang pernah disetujui.

TrustProof membuat satu bukti digital yang disetujui pemilik dan peminjam dengan dua kunci ECDSA independen. Isi privat dibagikan lewat ECDH dan enkripsi terautentikasi. File proof tetap dapat diperiksa secara independen ketika database tidak tersedia. Sistem tidak membuktikan kondisi fisik barang, kebenaran pernyataan, identitas sipil, atau waktu tanda tangan yang tersertifikasi.

Judul akademik: **Implementasi Elliptic Curve Cryptography untuk Pengamanan dan Verifikasi Integritas Kesepakatan Digital Antar Pengguna Berbasis Web**. Tagline: *Every agreement deserves proof.*

## 2. Pengguna dan keberhasilan
| Persona | Kebutuhan | Hasil yang diamati |
| --- | --- | --- |
| Pemilik A | Menetapkan barang, kondisi, jadwal dan ketentuan | Draft, preview dan signature A tersimpan |
| Peminjam B | Membaca versi yang sama dan memberi persetujuan | Dekripsi berhasil; signature B atas payload identik |
| Pemeriksa | Menguji bukti tanpa percaya dashboard | Impor proof lokal; lihat hasil masing-masing signature dan status trust |
| Dosen/kelompok | Melihat penerapan ECC dalam <=5 menit | Autentikasi kunci, encrypted sharing, dua signature, tamper gagal |

Target penerimaan: dua akun dalam dua konteks browser, 100% tes P0 lulus, tidak ada private key/plaintext ketentuan pada server/log, proof asli valid 2/2 dan perubahan satu byte terdeteksi. Sasaran UX: interaksi crypto normal <2 detik pada perangkat demo; ukur aktual, jangan klaim angka sebelum diukur.

## 3. Scope
### P0 / wajib sebelum deadline
- Supabase Auth (email/password untuk demo terkontrol; verifikasi email sesuai konfigurasi), profil pseudonim, sesi dan logout.
- Registrasi ECDSA P-256 dan ECDH P-256 terpisah; proof-of-possession signing key; public key challenge-response pada operasi sensitif.
- Persistence nonextractable CryptoKey dalam IndexedDB; deteksi kunci hilang dan penjelasan recovery.
- Pilih counterpart lewat kode akun acak yang dibagikan manual; hindari direktori email publik.
- Draft peminjaman, review, fingerprint comparison/pinning, freeze versi, invitation untuk akun yang ditentukan.
- Enkripsi isi di browser A; dekripsi hanya di browser kedua pihak dengan ECDH/HKDF/AES-GCM.
- Signature pemilik, kemudian signature peminjam, atas canonical payload identik; status dihitung dari signature terverifikasi.
- Ekspor proof JSON, verifier lokal tanpa login/API, status signature dan trust yang terpisah.
- Inspector publik, tamper playground lokal, test suite, print/PDF representasi sederhana dan demo <=300 detik.

### P1 / sesudah P0 stabil
Lampiran foto beserta digest file dan encrypted storage, bukti pengembalian sebagai perjanjian baru, QR navigasi, recovery/backup terenkripsi yang didesain ulang, aksesibilitas lanjutan. Jika diambil, dokumentasikan versi schema baru dan pengujian. Hash foto tidak boleh ditambahkan tanpa file yang bisa diverifikasi.

### Di luar MVP
Blockchain, CA/PKI tersertifikasi, PAdES, e-meterai, KYC, pembayaran, chat, pengiriman WhatsApp/email otomatis, tanda tangan gambar sebagai bukti kriptografi, pihak >2, general contract builder, OCR keaslian sembarang PDF, ECC aritmetika buatan sendiri, hash-chain audit, multi-device sync dan forward secrecy. Tidak ada kebutuhan membayar layanan atau mempublikasikan data kuliah.

## 4. Alur end-to-end
1. A dan B membuat akun, login di browser/profil berbeda, membuat dua pasangan key di perangkat masing-masing. Server hanya menerima public JWK.
2. Registrasi key dibuktikan dengan signature atas challenge server yang mengikat kedua public key. UI menjelaskan tidak ada pemulihan private key.
3. Kedua pihak berbagi kode akun dan membandingkan **fingerprint lengkap untuk signing dan ECDH** melalui tatap muka/kanal lain; pin hasilnya secara lokal.
4. A membuat draft: nama barang, asset code opsional, kondisi, kelengkapan, waktu mulai/jatuh tempo dan ketentuan. Draft P0 tersimpan lokal; server tidak menyimpan plaintext.
5. A menentukan B yang sudah punya kunci, memeriksa fingerprint B, dan memilih “Kunci versi & undang”. Browser membentuk isi canonical, mengenkripsi dengan kunci turunan ECDH, membuat payload final dan mengirim ciphertext/header.
6. Server memvalidasi sesi, challenge action-bound, schema, key registry dan pemilik. Transaksi membekukan versi serta mengeluarkan link undangan khusus B. A membagikan link sendiri.
7. A mendekripsi ulang payload yang diterima, membandingkan dengan preview, memberi consent dan menandatangani payload final. Edit tidak lagi tersedia.
8. B login dari link, lolos challenge, memeriksa kedua fingerprint dan versi, mendekripsi isi, memverifikasi signature A, lalu menyetujui dan menandatangani byte yang sama.
9. Server memverifikasi signature B, keanggotaan, versi dan hash lalu secara atomik menandai completed hanya jika keduanya valid.
10. A/B mengekspor proof dan representasi print. Verifier lokal dapat memeriksa signature tanpa login dan tanpa server. Ketentuan tetap terkunci bagi pemeriksa yang tidak punya kunci ECDH.
11. Tamper playground membuat salinan di memori, mengubah ciphertext/header/signature dan menjalankan verifier lagi. Record asli tidak diubah.

## 5. Data yang disetujui dan batas proof
Kontrak byte lengkap ada di [ARCHITECTURE](docs/ARCHITECTURE.md). “Canonical payload” = header identitas/versi/key snapshot dan envelope terenkripsi, bukan hanya teks preview atau digest dari server. Isi ketentuan berada dalam plaintext JSON canonical sebelum enkripsi. Kedua pengguna menandatangani byte payload yang sama setelah dekripsi dan pemeriksaan isi.

Signature tidak memasukkan signature lain sehingga keduanya independen dan tidak melingkar. Role, dua user ID, dua pasang fingerprint dan version terikat di header. Waktu server penerimaan dan label dashboard bukan trusted timestamp dan berada di luar consent payload. Waktu dibuat di dalam payload adalah pernyataan pembuat, bukan bukti waktu independen.

PDF/print menampilkan isi hasil dekripsi, agreement ID, version, payload hash dan fingerprint, serta label **“Representasi perjanjian; verifikasi menggunakan proof JSON”**. Mengubah PDF tidak otomatis membatalkan proof JSON karena PDF bukan byte yang ditandatangani. PDF arbitrer tanpa proof menghasilkan **tidak dapat diverifikasi**, bukan “palsu”.

## 6. State machine
| State | Transisi sah | Aturan |
| --- | --- | --- |
| local_draft | freeze -> awaiting_owner | Belum memiliki signature; edit hanya lokal |
| awaiting_owner | sign A -> awaiting_borrower; cancel -> cancelled | Payload final immutable |
| awaiting_borrower | sign B -> completed; decline -> declined; cancel A -> cancelled | B wajib memverifikasi A dahulu |
| completed | terminal | Dua signature valid; tidak dapat edit/cancel/rewrite |
| declined / cancelled | terminal | Signature historis tetap dapat matematis valid; consent belum lengkap |
| superseded | terminal versi lama | Versi pengganti baru, tidak memindahkan signature |

MVP boleh membatasi satu versi final per agreement dan membuat agreement ID baru untuk revisi. Jika mendukung version increment, wajib melaksanakan supersede atomik dan pengujian race. Jangan mencampur kedua model. **Pilihan default P0: satu frozen version = 1, revisi membuat agreement ID baru dengan replacesAgreementId.** Satu record completed tidak dapat diganti. Link lama tidak menunjuk versi baru secara diam-diam.

## 7. Routes dan UX per halaman
Rincian ukuran komponen, referensi dan states ada di [DESIGN](docs/DESIGN.md).

| Route | Akses | Isi dan aksi utama | Error/empty/loading |
| --- | --- | --- | --- |
| / | Publik | Hero, contoh peminjaman, tiga langkah, CTA “Buat perjanjian” / “Verifikasi bukti” | Tidak ada statistik palsu; contoh berlabel |
| /login, /register | Publik | Supabase Auth; setelah login arahkan setup/proof key | Kredensial salah, email belum terverifikasi, rate limit; pesan generik |
| /auth/callback | Callback | Validasi alur Auth dan redirect allowlist | Gagal callback -> login dengan pesan aman |
| /onboarding/keys | Login | Jelaskan dua kunci, generate, persistence check, challenge registration, fingerprint | Browser tidak didukung, IndexedDB gagal, key sudah terdaftar/hilang |
| /dashboard | Login | Tabel perjanjian, filter status, CTA, kode akun; judul privat didekripsi lokal | Skeleton, belum ada data, koneksi gagal, isi terkunci |
| /agreements/new | Login + key | Form kiri dan preview kanan; pilih B; fingerprint; freeze & copy link | Validasi inline, B belum punya key, key berubah, konfirmasi freeze |
| /agreements/[id] | Dua peserta | Preview terdekripsi, role/key fingerprints, status A/B, timeline server berlabel, export/print | 404/akses ditolak generik, decrypt gagal, stale state, key hilang |
| /agreements/[id]/sign | Peserta sesuai giliran | Review lengkap, checkbox consent tanpa default, signature nyata | Consent kosong, versi berubah, challenge expired, sign gagal |
| /invite/[token] | Login B | Ringkasan minimal, binding akun, login lalu validasi token | Token habis/expired/akun salah; tanpa bocor isi |
| /verify | Publik | Impor proof JSON lokal, signature A/B, trust, payload hash; opsional decrypt dengan key lokal | File salah, oversized, incomplete, unsupported schema, tampered, trust unknown |
| /inspector | Publik (file lokal) | Byte count, digest, JWK publik, signature, HKDF metadata, ciphertext, langkah verifikasi | Tidak ada private key, shared secret atau plaintext default |
| /settings/keys | Login | Fingerprint, status perangkat, pin counterpart, keterbatasan recovery, revoke/reset | Reset tidak memulihkan data; tidak mengganti key historis |

Cloud routes available in source: `GET /api/profile`, `POST /api/participants/lookup`, `GET /api/agreements`, `POST /api/agreements/freeze/challenge`, `POST /api/agreements/freeze`, `POST /api/invitations/consume`, `GET /api/agreements/[id]`, and borrower-only challenge/sign routes. This is implementation progress, not evidence of cloud acceptance until the migration and two-user flow are exercised.

Protected API contract dan schema database dirinci pada ARCHITECTURE. Semua halaman mempunyai focus state, label, error tekstual dan loading yang tidak mengklaim berhasil sebelum response.

## 8. Acceptance criteria yang dapat diuji
| ID | Prioritas | Given / When / Then |
| --- | --- | --- |
| AC01 | P0 | Dua akun A/B login terpisah; key generation -> dua pasangan berbeda per akun, private nonextractable, reload tetap bisa sign/decrypt |
| AC02 | P0 | Sesi valid tanpa signature challenge / nonce salah / expired / reused / operation lain -> operasi sensitif ditolak server |
| AC03 | P0 | Registrasi/rotasi key -> ownership proof terikat user, sesi dan kedua public keys; fingerprint berubah harus dikonfirmasi ulang |
| AC04 | P0 | Draft tidak lengkap, due <= start, counterpart sama, unregistered key, input oversized -> freeze ditolak; data lengkap -> canonical payload valid |
| AC05 | P0 | B membuka invitation -> hanya B dan A boleh membaca record; user C, anon dan URL tebakan ditolak termasuk lewat Supabase langsung |
| AC06 | P0 | A dan B derive untuk konteks identik -> keduanya decrypt ketentuan sama; C/key salah/AAD/IV/tag/ciphertext termutasi -> gagal tertutup |
| AC07 | P0 | Payload freeze -> A menandatangani, lalu B -> 2 signature valid atas hash/byte identik, user dan role yang tepat; bukan dua signature A |
| AC08 | P0 | B sign dahulu / replay versi lain / request paralel / sign setelah cancel -> ditolak; completed hanya dari transaksi valid 2/2 |
| AC09 | P0 | Edit isi sesudah freeze -> buat perjanjian baru; proof lama tetap utuh dan signature tidak dipindah |
| AC10 | P0 | Proof diekspor -> verifier tanpa login/API memverifikasi kedua signature dan fingerprint; tanpa trust pin ditampilkan “identitas belum dikonfirmasi” |
| AC11 | P0 | Header/ciphertext/key/signature diganti -> verifier menolak atau menunjukkan signature invalid; reorder object keys tidak mengubah JCS/hash |
| AC12 | P0 | Proof satu signature -> incomplete, bukan completed; schema asing -> unsupported; sembarang PDF -> unverifiable |
| AC13 | P0 | Inspector/log/request/database diperiksa -> tidak ada private scalar, raw shared secret, AES key atau plaintext ketentuan |
| AC14 | P0 | Kunci IndexedDB hilang/reset -> sign/decrypt lama diblok dan dijelaskan; login/reset password tidak diklaim memulihkan private key |
| AC15 | P0 | Print/PDF dibuat -> watermark/label representasi, hash dan fingerprint tersedia; tidak mengklaim PAdES atau legal certification |
| AC16 | P0 | Desktop 1440px dan mobile 390px, keyboard saja -> alur utama dapat dipakai, status tak hanya warna, tanpa overflow halaman |
| AC17 | P0 | Rehearsal dengan dua browser -> auth key, shared decrypt, dual signature, independent verify, tamper diperlihatkan <=300 detik |
| AC18 | P0 | Repo/histori diperiksa -> tak ada PDF kuliah, screenshot penuh, private-key screenshot, secret .env atau data nyata yang tak perlu |

## 9. Arsitektur dan schema ringkas
Browser menangani key, JCS, enkripsi, signature dan local verification. Next.js route handlers memvalidasi sesi, challenge, registry trust context dan signature publik. Supabase Auth menangani akun; Postgres menyimpan public key, ciphertext, signature dan metadata minimum. Private draft/ketentuan tidak dirender di server.

Entitas: profiles, key_sets (append-only), agreements, agreement_versions (immutable), signatures (append-only), invitations, auth_challenges, audit_events (append-only metadata minimal). Unik signature per agreement/version/role; auth UID bukan field yang boleh dipercaya dari request. Kontrak field, foreign keys, invariants, RLS dan API ada di ARCHITECTURE.

## 10. Privacy dan trust
Nama tampilan boleh pseudonim; jangan minta NIK, alamat, rekening atau data kampus. Server masih mengetahui user IDs, hubungan peserta, timestamps, ukuran ciphertext, public keys dan pola akses. Ekspor proof mengungkap metadata itu; pengguna harus diberi penjelasan sebelum mengunduh/membagikan. Jangan publikasikan perjanjian default.

Fingerprint yang dibawa file sendiri belum membuktikan identitas manusia. Pembandingan out-of-band/pin diperlukan dan trust harus terpisah dari validitas signature. Registry server bukan CA. Server kompromi dapat menyajikan JavaScript jahat dan mengganti key untuk perjanjian masa depan; lihat threat model SECURITY.

Private key disimpan lokal per origin/browser; tidak ada jaminan secure enclave/PIN. Kehilangan storage membuat signature baru dan dekripsi arsip tidak tersedia; password reset hanya akun. Static ECDH tidak memiliki forward secrecy. Retensi data demo 30 hari setelah penilaian sebagai target operasional; pembersihan harus dicatat, bukan diasumsikan otomatis sudah ada.

## 11. Milestones (WIB)
| Waktu target | Output | Gate sebelum lanjut |
| --- | --- | --- |
| 10 Des | Spesifikasi, repo private, baseline demo lokal, project Supabase | Repo/dokumen ada; demo lokal dan scaffold Auth/key-proof ada. Project belum terhubung dan belum memenuhi P0 multi-akun |
| 11 Des | Scaffold Auth, key registry/persistence | Dua browser dengan sign challenge dan reload lulus |
| 12 Des | Encrypted sharing dan payload lintas browser | A/B decrypt; C/tamper gagal |
| 13 Des | Freeze, invite, dual signatures | State/race/replay dan RLS lulus |
| 14 Des | Export, independent verifier, tamper | Verifier offline tidak percaya DB |
| 15 Des | Desain, responsive, print, UX errors | AC16 dan audit kebocoran lulus |
| 16 Des sebelum 20.00 | Feature freeze, laporan/video, rehearsal | Seluruh P0 lulus, demo <=5 menit |
| 17 Des 08.00-09.30 | Smoke test dan buffer submit | Backup artefak, tautan, video; selesai sebelum 10.00 |

Jika terlambat: potong animasi, foto, QR dan polish tambahan; jangan memotong dual signature, key authentication, encrypted sharing, independent verification atau tes manipulasi. Deployment publik opsional jika lingkungan lokal dan video dapat memenuhi ketentuan dosen; jangan menebak rubrik dosen di luar instruksi yang tersedia.

## 12. Demo script (target 4 menit 45 detik)
| Durasi | Aksi nyata | Penjelasan singkat |
| --- | --- | --- |
| 00:00-00:25 | Perkenalkan dua akun di dua browser; kamera/laptop contoh | Masalah versi kesepakatan dan fokus ECC |
| 00:25-00:55 | Lakukan satu challenge-response dan tampilkan public fingerprints | Bukti penguasaan key; ECDSA/ECDH terpisah |
| 00:55-01:40 | A isi draft pendek, freeze dan signature A | Ketentuan dienkripsi; canonical payload dikunci |
| 01:40-02:25 | B buka undangan, cocokkan fingerprint, decrypt, review dan sign | Dua private key menyetujui byte yang sama |
| 02:25-03:10 | Tampilkan 2/2, export proof, buka verifier lokal tanpa login | Signature bisa diperiksa tanpa status server |
| 03:10-04:00 | Tamper ciphertext atau due date melalui re-encrypt salinan tanpa resign; verify | Perubahan menghasilkan signature gagal |
| 04:00-04:30 | Inspector: hash, signature publik, salt/IV/AAD; wrong-key decrypt gagal | ECDH -> HKDF -> AES-GCM; jangan tampilkan secret |
| 04:30-04:45 | Jelaskan PDF, trust dan kehilangan key | Integritas bukan sertifikasi hukum; akhiri |

Siapkan akun demo dan browser sebelum presentasi, tetapi lakukan signature dan tamper secara live. Jangan hard-code “valid”. Sediakan video fallback dan proof fixture sintetis; labeli fallback bila dipakai.

## 13. Risiko dan definition of done
Risiko utama: XSS menyalahgunakan key nonextractable, public key substitution, kehilangan IndexedDB, salah canonicalization, race signing/cancel, dan scope terlalu luas. Mitigasi dan residual risk terperinci di SECURITY; kasus tes di TEST_PLAN.

Implementasi selesai hanya setelah seluruh P0 terbukti, migrations/RLS terdokumentasi, build/typecheck/lint serta suite wajib lulus, panduan setup diuji, dua pengguna nyata berhasil, demo <=300 detik dan status README diperbarui. Pembuatan dokumen ini sendiri tidak memenuhi definition of done aplikasi.
