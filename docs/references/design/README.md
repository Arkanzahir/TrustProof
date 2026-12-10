# Referensi visual & provenance

Status: referensi untuk implementasi, bukan screenshot UI TrustProof yang sudah selesai.
Sumber: screenshot yang disediakan pengguna dari percakapan “Pelajari Materi Kriptografi”, termasuk screenshot lanjutan yang dikirim 10 Desember 2026.

## Aset yang disimpan
| File | Sumber dan crop rectangle (px) | Ukuran output | Kegunaan |
| --- | --- | --- | --- |
| landing-reference.png | image(8).webp: x684 y226 sampai x1118 y552 |434x326 | White hero + product preview |
| dashboard-reference.png | image(8).webp: x1134 y226 sampai x1567 y552 |433x326 | Sidebar/tabel/badge |
| agreement-editor-reference.png | image(8).webp: x684 y631 sampai x1118 y940 |434x309 | Kanvas dokumen dan panel; parsial |
| signing-reference.png | image(8).webp: x1134 y631 sampai x1567 y940 |433x309 | Preview dan panel signing; parsial |
| verification-reference.png | Screenshot lanjutan pengguna: x684 y419 sampai x1118 y745 |434x326 | Dropzone dan explanation panel |

Crop persegi saja dari kartu visual. Tidak menyimpan screenshot penuh, taskbar, sidebar akun/chat, title percakapan, composer atau aplikasi latar. Metadata gambar tidak diteruskan. Resolusi rendah/parsial sebagaimana sumber; jangan memperlakukan teks kecil sebagai requirement.

Kartu inspector pada screenshot lanjutan **tidak disimpan** karena menampilkan blok bertuliskan PRIVATE KEY. Walaupun mungkin contoh, tidak ada kebutuhan menyimpan material tersebut. Penggantinya: deskripsi panel inspector dengan JSON publik, SHA-256, public key fingerprint, signature dan verification steps di [DESIGN](../../DESIGN.md).

## Galeri
### Landing
![Referensi landing white hero](landing-reference.png)

### Dashboard
![Referensi dashboard tabel dokumen](dashboard-reference.png)

### Create Agreement
![Referensi editor dokumen, crop parsial](agreement-editor-reference.png)

### Digital Signing
![Referensi preview dan signing, crop parsial](signing-reference.png)

### Verification Portal
![Referensi dropzone verifikasi](verification-reference.png)

## Atribusi dan keterbatasan
Screenshot menampilkan kartu gambar dari beberapa produk; tidak tersedia tautan asal pasti untuk setiap kartu. Label/branding yang terlihat pada sebagian kartu bukan bukti seluruh gambar berasal dari Documenso, PandaDoc, Linear atau OpenSign. Jangan membuat atribusi palsu. Crop ini diterbitkan sebagai referensi visual akademik sesuai permintaan pengguna; bukan aset produk TrustProof dan tidak dipakai di UI aplikasi. Screenshot menunjukkan interface dan branding pihak ketiga, tanpa tautan asal per kartu dan tanpa pernyataan afiliasi. Untuk penggunaan di luar konteks dokumentasi akademik, gunakan tautan resmi di bawah dan minta izin pemilik aset bila diperlukan.

Tautan resmi terverifikasi pada 10 Desember 2026:
- [Documenso](https://documenso.com/) · [repo](https://github.com/documenso/documenso)
- [PandaDoc](https://www.pandadoc.com/)
- [Linear](https://linear.app/)
- [OpenSign](https://www.opensignlabs.com/) · [repo](https://github.com/OpenSignLabs/OpenSign)

Lihat [DESIGN](../../DESIGN.md) untuk pemetaan setiap referensi ke halaman TrustProof. Sebelum membuat repository publik atau mendistribusikan crop di luar kebutuhan akademik ini, tinjau ulang hak penggunaan aset; alternatif aman untuk dokumentasi publik adalah tautan resmi dan deskripsi.
