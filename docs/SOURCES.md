# Sources & pemetaan materi

Diperiksa 10 Desember 2026. Sumber hanya ditautkan; **tidak ada PDF kuliah yang diunggah ke repository**. Edisi publik2025 di bawah berhasil dibuka. File PDF asli yang pernah dilampirkan pada chat lama tidak tersedia dalam konteks ini; jangan mengklaim edisi ini identik byte dengan lampiran kuliah pengguna.

## Acuan utama ECC — Rinaldi Munir, ITB
| Materi | URL resmi | Pemetaan proyek |
| --- | --- | --- |
| ECC Bagian1 (2025),24 halaman | [PDF resmi](https://informatika.stei.itb.ac.id/~rinaldi.munir/Kriptografi/2025-2026/24-ECC-Bagian1-2025.pdf) | Dasar grup, medan berhingga dan aritmetika modular; bahan penjelasan konsep |
| ECC Bagian2 (2025),53 halaman | [PDF resmi](https://informatika.stei.itb.ac.id/~rinaldi.munir/Kriptografi/2025-2026/25-ECC-Bagian2-2025.pdf) | Kurva/operasi titik, scalar multiplication, key pair dan ECDH; ECDH dijelaskan pada slide41-43 |
| Halaman mata kuliah | [IF4020 2025/2026](https://informatika.stei.itb.ac.id/~rinaldi.munir/Kriptografi/2025-2026/kripto25-26.htm) | Konteks daftar bahan; ECDSA memiliki bahan tersendiri di luar dua PDF ini |

Gunakan rumus Q=dG dan kesamaan a(bG)=b(aG) untuk menghubungkan konsep dengan key generation/agreement browser. Jangan menyalin nilai kurva kecil contoh kuliah menjadi parameter keamanan aplikasi. P-256 dipakai pada aplikasi.

Bagian2 mencantumkan ECDSA sebagai penggunaan ECC; rincian implementasi signature, hybrid encryption dan protokol web di proyek ini merupakan **materi tambahan**. ECEG/encoding pesan menjadi titik dalam kuliah bukan algoritma enkripsi dokumen yang dipilih MVP ini.

## Materi tambahan — engineering dan protokol
| Topik | Sumber primer | Pemakaian |
| --- | --- | --- |
| Web Crypto primitives/format | [W3C Web Cryptography API](https://www.w3.org/TR/webcrypto/) | ECDSA/ECDH, SHA-256, HKDF, AES-GCM dan CryptoKey. Halaman kini menampilkan Level2 Working Draft; gunakan subset stabil yang didukung browser dan catat versi pengujian |
| Canonical JSON | [RFC8785 JCS](https://www.rfc-editor.org/rfc/rfc8785) | Byte payload konsisten |
| Key derivation | [RFC5869 HKDF](https://www.rfc-editor.org/rfc/rfc5869.html) | Extract/expand setelah ECDH; konteks protokol proyek dirancang sendiri |
| Fingerprint | [RFC7638 JWK Thumbprint](https://www.rfc-editor.org/rfc/rfc7638.html) | Fingerprint dari public JWK |
| Auth server | [Next.js authentication](https://nextjs.org/docs/app/guides/authentication) | Validasi sesi dan otorisasi di server |
| Supabase SSR | [Supabase Next.js guide](https://supabase.com/docs/guides/auth/server-side/nextjs) | Klien server/browser dan alur sesi resmi |
| RLS | [Supabase Postgres RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) | Pembatasan akses rows |

Desain challenge-response, consent dua role, signed ciphertext, AAD/header binding, state machine, recovery limitation dan threat model adalah keputusan arsitektur TrustProof, bukan klaim protokol ini diajarkan seluruhnya di dua PDF ECC. Implementasi akademik ini memerlukan pengujian; spesifikasi tidak setara audit keamanan formal.

## Referensi visual
[Documenso](https://documenso.com/), [PandaDoc](https://www.pandadoc.com/), [Linear](https://linear.app/), [OpenSign](https://www.opensignlabs.com/) serta crop pengguna. URL produk resmi berhasil dibuka; URL asal tiap kartu gambar pengguna belum dapat dipastikan. Detail atribusi dan status ada di [DESIGN](DESIGN.md) dan [provenance](references/design/README.md).
