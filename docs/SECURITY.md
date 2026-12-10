# Security, threat model & privacy

Status: desain keamanan yang wajib diuji saat implementasi; **bukan laporan audit aplikasi yang sudah ada**. Kontrak byte/endpoint/schema ada di [ARCHITECTURE](ARCHITECTURE.md), acceptance criteria di [PRD](../PRD.md).

## 1. Apa yang dibuktikan
ECDSA mengikat canonical payload ke penguasaan signing private key. Dua signature yang valid berarti dua key yang ditetapkan role header menandatangani byte identik. Enkripsi AES-GCM melindungi isi privat dan mendeteksi perubahan ciphertext/AAD ketika key benar. Ini tidak membuktikan identitas sipil, kondisi fisik barang, kebebasan persetujuan, waktu legal atau kebenaran ketentuan.

Tidak ada klaim CA, PKI resmi, tanda tangan elektronik tersertifikasi, PAdES, e-meterai, legal certification, trusted timestamp, “anti-hack”, atau penemuan kriptografi baru. Interpretasi hukum berada di luar scope proyek ini.

## 2. Aset dan batas kepercayaan
| Aset | Lokasi | Pihak yang dipercaya |
| --- | --- | --- |
| Private ECDSA / ECDH | Nonextractable CryptoKey, IndexedDB origin perangkat | Browser, OS/perangkat dan JavaScript first-party |
| Shared secret / derived AES key | Memori browser sementara | Kode crypto dan runtime browser |
| Plaintext draft/ketentuan | Lokal perangkat; hasil decrypt | Pengguna, browser, rendering |
| Public key registry / account mapping | Supabase | Auth/DB/operator untuk binding akun awal, bukan identitas manusia |
| Frozen canonical payload + signatures | Server, lalu proof export | Integritas diperiksa lewat signature/pin, bukan flag DB |
| Auth session / challenge | Auth provider + backend | Supabase Auth, origin, server-side validation |
| Fingerprint pins | Lokal; pembanding out-of-band | Kanal pembandingan dan key material yang sudah dikenal |

Asumsi: perangkat peserta tidak sedang dikuasai penyerang; native Web Crypto dan HTTPS berjalan benar; implementasi JCS/schema benar; verifier yang dijalankan dapat dipercaya. Pengguna jahat yang menjadi peserta sah sudah dapat membaca dan membagikan plaintext. Aplikasi tidak dapat mencegah screenshot/redistribusi setelah dekripsi.

## 3. Threat model
| Ancaman | Kontrol wajib | Residual risk / tes |
| --- | --- | --- |
| Perubahan isi/header/ciphertext oleh jaringan/DB | Dual signature exact canonical bytes, GCM AAD, hash recompute | Penyerang dapat menghapus/menahan data; T-C03/T-C06/T-I06 |
| Pemalsuan signature atau role B memakai key A | Per-role snapshot, distinct UID dan keys, verify server+client | Kunci dicuri/dipakai XSS masih dapat sign; T-C04/T-I03 |
| Replay auth challenge | Random32,120s, session+action+requestHash+origin binding, consume atomik | Sesi/key yang masih dikuasai penyerang perlu revoke; T-A02..A06 |
| Replay agreement signature ke record lain | AgreementId,version,purpose,parties dan keys ada di signed header | Server lama/metadata tidak trusted; T-C05 |
| Substitusi public key / MITM registry | Full fingerprint signing+ECDH comparison out-of-band, pin, key-change block | Kontak pertama tetap rawan tanpa kanal terpercaya; T-K04 |
| Penyerang mengganti seluruh proof dengan key sendiri | Identity trust dipisahkan; compare external pins | Self-consistent forged identity dapat signature-valid/trust-unknown; T-V04 |
| IDOR / user C / direct Supabase bypass | Sesi per endpoint, object authorization, RLS read, revoke direct writes | Service-role bypass memerlukan checks eksplisit; T-R01..R05 |
| Race sign/cancel atau dua submission | Row lock, unique role, transaksi atomic | Availability bukan jaminan; T-I04/I05 |
| XSS / malicious dependency | Plain text render, no arbitrary HTML, CSP ketat, no analytics, patched pinned deps | Nonextractable key tetap dapat dipakai oleh skrip origin jahat; T-P03 |
| Malicious operator / compromised deployed JS | No stored plaintext/private keys, external pins, audited offline verifier | Server dapat menyajikan JS jahat untuk mencuri plaintext atau memakai key; tidak tahan server aktif jahat sepenuhnya |
| Database dump saja | Ciphertext, per-agreement salt/context, no private keys or tokens | Metadata, hubungan akun, timestamps dan ukuran bocor; T-P01 |
| Key loss / browser storage eviction | Persistence checks, clear warning, export proof, explicit reset process | Tidak ada recovery private key; historical decrypt dapat hilang permanen; T-K02/K03 |
| ECDH key compromise masa depan | Separate keys, per-envelope context/salt/IV | Static ECDH tidak forward secret; ciphertext lama dapat didekripsi jika salah satu private ECDH bocor |
| GCM nonce misuse / wrong context | Fresh random IV12 + salt32, bound header AAD/info, no fixed IV | Collision risk tidak nol; gunakan RNG native; T-C07/C08 |
| Invitation link leak | Target UID, token hash, expiry, login, no secret key in URL | Link metadata dapat bocor di history/log; no-referrer dan redaction; T-I07 |
| Oversized/malformed proof |128KiB limit, strict parse/schema/base64, no URL fetch | Browser resource exhaustion tetap harus ditangani; T-V05 |
| Pemalsuan waktu / audit log | Label claimed/received times; signature bukan time authority | Audit metadata dapat diubah operator; tidak ada trusted timestamp |
| Kebocoran PDF/export | Local-only export, warning metadata, no automatic upload | Penerima file dapat membagikannya; T-P02 |

## 4. Key trust dan lifecycle
Registry mengaitkan key dengan akun yang berhasil login dan proof-of-possession, bukan dengan KTP/nama asli. Signed registration mengikat signing public key dan ECDH public key ke UID/sesi, tetapi tidak menutup serangan registrasi akun palsu. Tidak ada CA trust root.

Sebelum freeze/sign, tampilkan fingerprint penuh kedua key untuk kedua peserta; tombol “Sudah dibandingkan melalui kanal lain” tidak dicentang default. Pin disimpan lokal. Jika key berubah, blok consent hingga pembandingan ulang eksplisit. Short fingerprint boleh dipakai untuk ringkasan, jangan untuk pembandingan final.

Bundle dapat memuat public key snapshot dan signature yang matematis valid tanpa identitas terpercaya. Verifier harus menampilkan “2 signature valid; identitas belum dikonfirmasi” bila belum ada external pin. Jangan menampilkan label “aman/legal/asli” tunggal yang mencampur trust dan integritas.

Revocation menghentikan signature baru di cloud, tetapi tidak menghapus matematika signature historis. Verifier offline tidak tahu status revocation terkini atau apakah key sudah bocor sebelum signature. Tidak ada trusted signing time untuk memecahkan ambiguitas ini. Rotasi tidak menulis ulang proof lama.

## 5. Persistence dan recovery
Keputusan P0: dua private CryptoKey nonextractable, disimpan via structured clone dalam IndexedDB. Tidak menyimpan JWK private/PKCS8/plaintext key di localStorage, server, Git, screenshot atau console. Status nonextractable bukan jaminan hardware-backed, PIN, biometrik atau kebal XSS.

Browser/origin berbeda memiliki key store berbeda. Domain preview dan produksi tidak berbagi key. Private/incognito mode dapat menghapus key saat ditutup; tampilkan peringatan dan gunakan profil demo persistent. Uji simpan-load key dengan sign/decrypt nyata sebelum mengizinkan onboarding selesai.

**Tidak ada private-key recovery atau backup/export di MVP.** Password reset Supabase hanya memulihkan akun. Hilang browser storage -> tidak dapat membuat signature key lama; hilang ECDH key -> bisa kehilangan dekripsi arsip. Salinan proof publik tetap dapat diverifikasi; jika counterpart masih punya ECDH key, ia masih dapat membaca isi pada perangkatnya.

Alur key-loss reset: recent account reauthentication + acknowledgement kehilangan + proof key baru; revoke key set lama, simpan set baru sebagai trust-reset, counterpart wajib re-pin. Jangan mengklaim kontinuitas penguasaan key lama. Reset tidak membuka ciphertext lama dan tidak memindahkan signature ke key baru. Account takeover dapat menyalahgunakan recovery ini; trust pin menangkap pergantian bagi counterpart yang sudah pin. Jika belum diimplementasikan dengan benar, fitur reset harus disabled dengan petunjuk keterbatasan.

Logout tidak menghapus key secara otomatis. Menghapus data lokal harus berkonfirmasi jelas mengenai kehilangan akses; tidak otomatis menghapus salinan cloud atau proof orang lain.

## 6. Kriptografi dan consent
ECDSA dan ECDH memakai pasangan key berbeda. Consent didomain-separate dari auth challenge. Jangan mengimplementasikan scalar math atau nonce ECDSA sendiri. Jangan menggunakan shared ECDH bits langsung sebagai AES key. HKDF context menyertakan header; IV/salt fresh per enkripsi; tag 128 bit.

Payload terenkripsi dan header keduanya ditandatangani. Sebelum sign, ambil payload final, cek hash/pins, decrypt dan tampilkan content dari byte yang benar-benar diproses. Jangan sign payload A sambil menampilkan preview B. Freeze immutable; revisi record baru dan dua consent baru.

Server memverifikasi public signature atas ciphertext canonical; tidak perlu mengetahui plaintext. Akun B yang sah secara teknis bisa menandatangani tanpa membaca atau mendekripsi lewat klien modifikasi. Sistem hanya dapat mewajibkan preview di klien resmi; signature tidak membuktikan pemahaman manusia.

## 7. Signed payload vs PDF
Authority proof = SignedPayloadV1 canonical bytes + signature raw64 + public key snapshots. PDF adalah representasi print lokal. Tidak mengandung signature PDF native/PAdES; hash PDF bukan payloadHash. Labelkan secara jelas pada setiap export.

Mengganti PDF saja tidak mengubah proof JSON; untuk memastikan tampilan, dekripsi dan render ulang dari proof menggunakan kode terpercaya. Tidak ada fitur otomatis “sembarang PDF asli/palsu”. File unsupported harus berstatus tidak dapat diverifikasi.

## 8. Web/API controls
Setiap handler memvalidasi sesi, schema dan object authorization; mutations cookie-auth memakai Origin/CSRF controls. Jangan percaya UID/role/state klien. RLS aktif dan direct mutation grants dicabut; service-role hanya server. RPC transaksi tidak callable oleh user langsung. Private responses no-store; jangan memasukkan data pengguna ke shared caches, static generation atau debug error.

Gunakan cookie/sesi sesuai SDK Supabase yang didukung; jangan menyatakan seluruh token HttpOnly jika arsitektur SDK browser tidak memenuhinya. Minimalkan akses JS pada sesi sejauh integrasi mendukung, dokumentasikan pilihan aktual. Tidak menaruh session identifier sendiri di localStorage.

Render user text ter-escape oleh React, tanpa dangerouslySetInnerHTML. CSP dengan sumber minimum dan nonce/hashes yang cocok Next.js; hindari unsafe-eval, arbitrary third-party scripts dan tracking. Terapkan frame-ancestors, nosniff dan referrer policy. HTTPS untuk deployment; localhost secure-context exception untuk pengembangan. Jangan melonggarkan proteksi hanya agar demo berjalan.

Batasi sizes, validasi mimetype tetapi jangan percaya extension saja, reject private JWK pada import, dan jangan memuat script/URL dari proof. Tidak ada private key viewer pada inspector. Read-only public verifier harus bekerja tanpa service-role atau Supabase token.

## 9. Privacy dan retensi
Data minimum: account email dalam Supabase Auth, pseudonim dan kode akun acak, public keys/fingerprints, encrypted payload, signature, recipient relationship, timestamps dan audit metadata minimum. Hindari NIK, alamat, rekening, kartu mahasiswa, telemetry personal dan isi chat.

Isi peminjaman tidak dikirim plaintext ke server. Draft disimpan lokal; export/print diproses lokal. Cloud masih melihat metadata dan ukuran ciphertext. Public proof mengungkap participant UUIDs, public keys, waktu dibuat dan ukuran, meskipun terms encrypted. Sebelum ekspor, beri penjelasan singkat dan sarankan tidak mengunggahnya ke repositori publik.

Retensi target: data demo sampai 30 hari setelah penilaian; challenge expired dipurge setelah24h; invitation expired dipurge sesuai kebutuhan audit minimal. Implementasi perlu job atau prosedur manual nyata sebelum menyatakan retensi otomatis aktif. Deletion cloud tidak menarik kembali proof yang sudah diekspor, browser counterpart atau backup provider. Jangan menjanjikan penghapusan menyeluruh tanpa kontrol pada semua salinan.

Materi kuliah hanya dirujuk lewat tautan resmi. Repo hanya menyimpan crop visual pengguna yang relevan. Screenshot penuh, sidebar pribadi dan gambar inspector yang berisi blok PRIVATE KEY tidak boleh diunggah. Provenance dan crop dicatat di references/design/README.md.

## 10. Gate sebelum demo
Semua P0 TEST_PLAN lulus; rekam bukti dengan akun sintetis. Periksa console, Network, DB sample dan git history untuk secret/plaintext. Review peran service-role, RLS bypass, nonce reuse, role mismatch, key trust dan key-loss UX. Dokumen ini tidak menyatakan pemeriksaan tersebut sudah dijalankan pada aplikasi.
