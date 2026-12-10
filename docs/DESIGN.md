# Design — TrustProof

Status: arahan desain untuk implementasi. Light mode putih, clean, tenang, profesional seperti aplikasi SaaS dokumen. Referensi merupakan inspirasi visual; tidak menyalin logo, teks pemasaran, klaim sertifikasi, fitur atau source code produk.

## 1. Referensi resmi terverifikasi
Diperiksa 10 Desember 2026 melalui halaman resmi yang berhasil dibuka. Tampilan situs dapat berubah; keputusan TrustProof di bawah adalah arahan proyek, bukan klaim bahwa semua situs memakai palet/layout yang sama.

| Referensi | Tautan resmi | Bagian yang diadaptasi untuk TrustProof |
| --- | --- | --- |
| Documenso | [Website](https://documenso.com/) · [Repository](https://github.com/documenso/documenso) | Referensi utama review dokumen, penandatangan, progress consent dan action panel |
| PandaDoc | [Website](https://www.pandadoc.com/) | Struktur dashboard/tabel dokumen, status dan preview editor |
| Linear | [Website](https://linear.app/) | Kerapian navigasi, hierarchy, spacing, empty states dan kualitas interaksi; TrustProof tetap light mode |
| OpenSign | [Website](https://www.opensignlabs.com/) · [Repository](https://github.com/OpenSignLabs/OpenSign) | Alur mengundang, review, menandatangani dan status proses |

Mengambil konsep tata letak tidak berarti memakai kode sumber atau lisensi produk tersebut. Jangan meng-copy branding atau memasukkan dependency dari repository referensi tanpa penilaian lisensi tersendiri.

## 2. Screenshot pengguna dan lanjutannya
Pengguna menyetujui ilustrasi landing/dashboard/editor/signing/verifier/inspector dari chat terdahulu, kemudian mengirim screenshot lanjutan pada 10 Desember. Referensi tersebut adalah image cards di dalam chat, bukan gambar aplikasi TrustProof yang sudah jadi.

Crop disimpan pada [galeri dan provenance](references/design/README.md). Hanya area visual kartu:
- [Landing](references/design/landing-reference.png): white hero dan preview produk.
- [Dashboard](references/design/dashboard-reference.png): sidebar ramping, tabel dan badge status.
- [Agreement editor](references/design/agreement-editor-reference.png): form/toolbar mengapit kanvas dokumen, crop parsial.
- [Signing](references/design/signing-reference.png): dokumen pusat dan panel aksi, crop parsial.
- [Verification](references/design/verification-reference.png): dropzone jelas dan penjelasan hasil.

Screenshot penuh dan sidebar chat pribadi tidak disertakan. Kartu Cryptography Inspector pada screenshot lanjutan mengandung blok bertuliskan PRIVATE KEY; **tidak disalin**. Padanan TrustProof hanya deskripsi: panel teknis berstruktur, JSON publik, hash, signature dan hasil pemeriksaan. Jangan menampilkan key privat untuk meniru referensi.

Kartu pengguna menampilkan produk/ilustrasi lain (misalnya label SignWell/Assini dan tampilan viewer dokumen), sehingga jangan menyebutnya screenshot Documenso/PandaDoc secara pasti. URL asli setiap kartu tidak tersedia; atribut sumber hanya “crop referensi dari screenshot yang disediakan pengguna”. Tautan resmi di bagian1 menjadi referensi produk yang terverifikasi. Crop resolusi rendah hanya untuk struktur/layout, bukan bahan production UI.

## 3. Design tokens
| Token | Nilai | Pemakaian |
| --- | --- | --- |
| Background | #F8FAFC | Area aplikasi |
| Surface | #FFFFFF | Card, preview, sidebar |
| Primary identity | #0D9488 | Accent, focus, icon dan elemen besar |
| Primary action | #0F766E | Button dengan teks putih; teal lebih gelap agar kontras teks kecil memadai |
| Text | #0F172A | Headings/body |
| Secondary | #64748B | Keterangan, bukan teks tipis pada background berwarna |
| Border | #E2E8F0 | Pemisah halus |
| Success | #166534 on #F0FDF4 | Signature valid |
| Pending | #92400E on #FFFBEB | Menunggu pihak |
| Error | #B91C1C on #FEF2F2 | Signature/decrypt gagal |
| Focus | #0D9488, ring 2px + offset | Keyboard focus |

Gunakan Inter sebagai default (Geist fallback/alternatif konsisten), self-host via next/font. Body14-16px line-height1.5; page title28-32px; hero44-56px desktop/32-36px mobile; mono12-13px untuk hash. Skala spacing4/8/12/16/24/32/48/64px, radius8-12px, border1px, shadow sangat ringan. Jangan menggunakan tiny gray text sebagai satu-satunya penjelasan risiko.

App max width1280px; sidebar232px, topbar64px, gutter24-32px. Dokumentasi preview lebar baca680-760px. Desktop editor dua kolom sekitar55:45. <=768px sidebar menjadi drawer, form/preview ditumpuk atau tabs dengan label; tombol sign tetap terlihat tanpa menutupi consent. 390px tidak ada overflow horizontal kecuali panel kode yang memang scroll.

## 4. Komponen dan perilaku bersama
shadcn/ui Button, Card, Input, Textarea, Select, Dialog, Checkbox, Tabs, Table, Badge, Skeleton, Toast, Alert. Lucide icons konsisten stroke1.5-2. Label Indonesia ringkas; istilah crypto lengkap dapat dijelaskan di tooltip/helper text.

Satu primary action per area. Loading button menampilkan proses nyata dan disabled untuk mencegah submission berulang. Toast bukan satu-satunya feedback; error penting tetap inline. Semua checkbox consent tidak tercentang default. Dialog freeze menerangkan versi terkunci dan revisi memerlukan perjanjian baru.

Badge lifecycle terpisah dari signature: Draft lokal / Menunggu pemilik / Menunggu peminjam / Selesai / Ditolak / Dibatalkan. Panel verifier menampilkan tiga baris terpisah: Integritas, Signature kedua pihak, Kepercayaan identitas. Green badge tanpa teks dilarang.

Motion opsional150-200ms untuk hover/dialog; hormati prefers-reduced-motion. Hindari neon, dark hacker theme, glow, hero gradient berlebihan, chart dekoratif, marketing metrics palsu dan tombol demo yang berpura-pura berhasil.

## 5. UX per halaman
### Landing
Topnav logo wordmark TrustProof, “Cara kerja”, “Verifikasi”, “Masuk”, CTA. Hero kiri: “Setiap kesepakatan punya bukti.” Subcopy tentang peminjaman dua pihak; kanan ilustrasi card perjanjian dengan label “Contoh”. Tiga langkah Buat -> Setujui -> Verifikasi. Section singkat manfaat dan batas proyek akademik. Tidak ada logo sertifikasi hukum.

### Auth dan onboarding keys
Auth card sederhana. Setelah sesi akun valid, stepper “Akun -> Kunci perangkat -> Siap”. Jelaskan signing dan encryption dengan dua ikon berbeda. CTA “Buat kunci pada perangkat ini”, persistence check lalu fingerprint penuh dengan copy. Alert jelas: “Kunci tersimpan di browser ini. Reset password tidak memulihkannya.” Jangan memamerkan private key sebagai keberhasilan onboarding.

### Dashboard
Sidebar Perjanjian, Verifikasi, Inspector, Kunci. Page header “Perjanjian saya” + “Buat perjanjian”. Cards ringkas jumlah menunggu/selesai hanya dari data nyata. Tabel kolom ID/barang setelah decrypt, peran, counterpart pseudonim setelah decrypt, versi, status dan terakhir diperbarui. Filter/tab Semua/Menunggu/Selesai. Empty state berisi CTA dan penjelasan; locked card menampilkan ID netral bila key tidak tersedia. Jangan expose nama barang plaintext demi search server.

### Create Agreement
Form kelompok Barang, Kondisi, Waktu peminjaman, Ketentuan, Peminjam. Right live preview dari nilai form (belum signed) berlabel “Draft lokal”. Date picker menampilkan WIB, konversi UTC transparan. Masukkan kode akun counterpart, tampil UID singkat dan dua fingerprints lengkap untuk pembandingan. Review lalu dialog “Kunci versi & buat undangan”. CTA disabled bila validation, key atau pins belum siap. Setelah freeze, ambil/decrypt payload final sebelum tombol signature A.

### Agreement detail dan signing
Canvas putih di tengah seperti dokumen rapi, action panel kanan. Header menampilkan ID, versi, role dan payloadHash. Panel dua penandatangan dengan fingerprint, status dan penerimaan server yang berlabel. Isi dibaca dari payload terdekripsi, bukan draft yang tertinggal. Checkbox consent dengan teks “Saya telah membaca ketentuan versi ini dan menyetujuinya”. Tombol “Tandatangani versi 1” menjalankan Web Crypto, bukan menggambar tanda tangan.

Jika B belum gilirannya, jelaskan menunggu signature pemilik. Jika decrypt/key trust gagal, hentikan sign dan beri penyebab/aksi. Setelah completed, tombol ekspor proof dan cetak representasi; jangan tampilkan edit. Timeline sederhana cukup; jangan mengklaim immutable ledger.

### Invitation
Login dan cek akun target sebelum memuat isi. Token invalid/expired/wrong-account menampilkan pesan generik. Jika token pernah dikonsumsi oleh B, gunakan link detail via dashboard; jangan membuat token menjadi akses publik. CTA copy link disediakan untuk A; user mengirim sendiri.

### Verification Portal
Mengadaptasi dropzone referensi pengguna: judul “Verifikasi bukti perjanjian”, helper “File diproses di perangkat ini”, drag/drop + pilih proof JSON <=128KiB. Hasil selalu menjelaskan format, hash, signature pemilik, signature peminjam, trust dan isi terkunci/terdekripsi. Link “Lihat detail teknis” ke inspector lokal.

Statuses: valid2/2+trust confirmed, valid2/2+trust unknown, incomplete1/2, invalid signature, malformed/unsupported, unverifiable PDF. Jangan memetakan semua keadaan selain green menjadi “palsu”. Label “Tanpa pemeriksaan status pencabutan terbaru” saat offline.

Tamper playground membuat salinan lokal. Tombol jelas “Ubah salinan ciphertext” / “Ganti public key pada salinan” / “Reset salinan”; hasil ditentukan verifier asli. Tidak menulis balik ke database.

### Cryptography Inspector
Panel/tab Payload / Public keys / Signatures / Encryption metadata / Verification. Tampilkan canonical byte length, computed SHA-256, header, public JWK, raw64 signatures, salt, IV, AAD digest dan hasil per langkah. Ciphertext collapsed default. Tidak menampilkan private key, shared secret, AES key, Supabase token atau dump environment.

Pelajaran tambahan dapat menampilkan rumus Q=dG dan a(bG)=b(aG) secara konseptual, **tanpa scalar privat nyata** dan tanpa berpura-pura melakukan point arithmetic yang Web Crypto tidak expose. Tautkan pemetaan bahan kuliah di SOURCES.

### Settings keys
Tampilkan perangkat/origin saat ini, fingerprints, status persistence dan revoked/active. Pin counterpart dapat dilihat lengkap. Recovery section menjelaskan batas sebelum action reset/revoke; semua tindakan destruktif lokal berkonfirmasi. Tidak ada “recover old key” button bila tidak diimplementasikan.

## 6. Aksesibilitas dan kualitas
Keyboard nav dan focus visible, form label+description, aria-live pada hasil crypto, error fokus ke field pertama yang salah, status memakai ikon/teks, target sentuh>=44px, reduced motion. Uji kontras teks AA; primary #0D9488 tetap warna identitas, tombol teks putih kecil memakai #0F766E. Long hash wrap/truncate dengan copy dan akses full value; jangan crop karakter pada mode compare.

Lakukan visual QA desktop1440x900 dan mobile390x844, state kosong/loading/error/sukses dan teks panjang Indonesia. Galeri referensi bukan pengganti screenshot UI yang nantinya dibangun; simpan QA implementasi terpisah dengan data sintetis.
