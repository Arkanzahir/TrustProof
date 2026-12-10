# Test plan — TrustProof

## Cloud two-account acceptance (basic flow passed; adversarial checks pending)

1. The configured academic test project has `supabase/migrations/202612110002_agreement_transactions.sql` applied. Verify migration status before repeating on another project.
2. Use two distinct browser profiles. Register/log in A and B; register a separate ECDSA/ECDH key set in each profile. Record both account codes.
3. From A, look up B by exact account code. Compare both full fingerprints through a separate channel; change either key in a test fixture and confirm freeze is rejected.
4. Create a synthetic loan with A. Confirm the plaintext preview matches the encrypted/decrypted payload, the owner signs once, state is `awaiting_borrower`, and the invitation fragment contains no secret key or agreement plaintext.
5. Open the fragment invitation in B, consume it while logged in as B, decrypt the canonical content, verify A's signature and hash, compare/pin A's fingerprints, then consent and sign.
6. Confirm B's signature is valid, state becomes `completed`, and dashboard shows both participants. Export the proof and verify both signatures offline; mutate one ciphertext byte and confirm verification/decryption fails.
7. Repeat invitation consume as account C, sign as A, replay B's challenge, change the payload after freeze, and directly query as anon/C. All must fail without disclosing plaintext.
8. Use synthetic names, dates and terms only. Run this on an empty academic/test project; keep or clean up test records only through a separately reviewed admin-only SQL procedure.

**Observed 11 Dec 2026:** steps 1–6's core path was exercised with disposable synthetic accounts in distinct browser contexts: Auth, signed key registration, account lookup, encrypted agreement creation, owner signature/freeze, invitation-fragment consume by the target account, borrower decryption/review/fingerprint pin, borrower signature and database `completed` state. Synthetic data was deleted afterward. This establishes a basic cloud happy path only. Steps 3's key-mismatch negative fixture, step 7's outsider/replay checks, independent offline verification of the cloud export, and direct RLS matrix below remain pending.

Status 11 Desember 2026: **happy path demo lokal dan cloud dua akun berjalan, tetapi belum memenuhi P0 penuh**. Tabel ini adalah kewajiban pengujian, bukan klaim sertifikasi atau keamanan produksi. Seluruh kasus di bawah P0 kecuali yang ditandai P1. Gunakan data sintetis, bukan private key/dokumen nyata.

Playwright smoke test mencakup local key persistence, dua signature di satu browser, owner/borrower consent review, ekspor/impor proof, verifikasi lokal, tamper ciphertext, private JWK rejection, auth/onboarding states, fail-closed unauthenticated API, viewport mobile, dan browser errors. Cloud happy path dua akun juga dijalankan manual menggunakan akun sementara; itu tidak menggantikan negative/adversarial tests atau RLS matrix. Lihat bukti dan residual scope di [IMPLEMENTATION_LOG](IMPLEMENTATION_LOG.md).

RLS subset 11 Desember: A/B dapat membaca agreement/version participant; C dan anon tidak mendapat row; invitation/challenge tidak dapat dibaca authenticated; direct agreement insert ditolak; authenticated execute `consume_invitation` ditolak. Lengkapi sisanya pada tabel RLS berikut sebelum menganggap seluruh matriks lulus.

## 1. Lingkungan dan pelaporan
Target Chrome dan Edge stabil yang tersedia pada hari implementasi; catat versi aktual, OS, origin dan commit SHA. Dua browser contexts/profiles persistent terpisah untuk A/B, satu C outsider, dan sesi anon. Jangan hanya menekan dua tombol untuk satu user.

Unit/integration: Vitest atau runner setara; E2E: Playwright atau setara; DB/RLS: local Supabase atau project uji terpisah dengan akun A/B/C. Gunakan Web Crypto nyata pada crypto tests. Mock boleh untuk network failure, tidak untuk “signature valid”. Simpan fixture key hanya sintetis khusus tes, jangan menggunakan key perangkat developer. Bila private fixture dibutuhkan untuk runner, beri label TEST ONLY dan jangan memasukkannya ke asset browser produksi.

Saat implementasi tambahkan docs/IMPLEMENTATION_LOG.md: command, tanggal WIB, commit, environment, jumlah pass/fail/skip, bukti kritis dan residual risks. Tes skipped tidak dihitung passed. Status dokumen yang ditulis bukan bukti tes runtime.

## 2. Crypto dan canonicalization
| ID | Langkah | Hasil wajib |
| --- | --- | --- |
| T-C01 | Import official RFC8785 test vectors; ubah urutan key/whitespace payload | Byte JCS dan digest sama; array order tetap signifikan |
| T-C02 | Generate ECDSA A/B; sign canonicalBytes asli; native verify di browser+Node | Dua raw64 signature valid; verify tidak memakai digest sebagai message |
| T-C03 | Ubah satu byte ciphertext, dueDate melalui re-encrypt salinan, atau header | Signature payload termodifikasi gagal; re-encrypt tanpa resign tidak valid |
| T-C04 | Sign dengan A lalu letakkan sebagai role B; ubah userId/kid/signature bytes | B invalid atau bundle ditolak; user berbeda dan key tepat wajib |
| T-C05 | Replay signature ke agreementId lain, version lain atau domain challenge | Ditolak; signature challenge tidak diterima sebagai consent |
| T-C06 | A/B ECDH derive dengan konteks identik; C mencoba | A/B mendapat plaintext identik, C decrypt gagal |
| T-C07 | Ubah salt, IV, ciphertext tag, AAD/header atau HKDF info | GCM decrypt gagal tertutup; tidak ada plaintext parsial |
| T-C08 | Encrypt content sama dua kali, cek salt32/IV12/tag128 dan output | Fresh salt/IV, ciphertext berbeda dan kedua roundtrip sukses; inspeksi RNG memakai crypto API (tes sampel bukan bukti RNG mutlak) |
| T-C09 | Invalid curve, off-curve point, x/y salah ukuran, private d, DER atau signature panjang salah | Strict reject; tidak fallback permissive |
| T-C10 | Duplicate JSON keys, unsupported schema/alg, lone surrogate, unknown fields dan malformed base64 | Parse/schema error; tidak “best effort verified” |
| T-C11 | Unicode NFC/non-NFC, field kosong/null, date UTC dan batas ukuran | Perilaku sesuai schema; verifier tidak menormalisasi isi sesudah sign |
| T-C12 | Ganti signing/encryption key memakai public point sama | Registry/payload validation menolak key reuse lintas tujuan |
| T-C13 | Recompute hash sendiri; ganti payloadHash file tanpa mengubah payload | Hash mismatch ditolak, tidak percaya hash yang diimpor |

Fixture signed payload tidak memakai signature konstan hard-coded sebagai pengganti verify. ECDSA dapat menghasilkan signature berbeda untuk pesan sama; jangan menguji equality signature atau memerlukan low-S jika protokol belum menetapkannya.

## 3. Key persistence dan trust
| ID | Langkah | Hasil wajib |
| --- | --- | --- |
| T-K01 | Generate dua pasangan; inspect extractable; simpan/reload IndexedDB | Private extractable=false; sign dan decrypt tetap berjalan setelah reload |
| T-K02 | Logout/login profil yang sama, lalu origin/profil lain | Profil asal punya key; origin/profil baru jelas “kunci tidak tersedia”, tidak auto-recover |
| T-K03 | Hapus storage uji, lakukan password reset/login | Private key lama tidak kembali; sign/decrypt arsip diblok, pesan kehilangan jelas |
| T-K04 | Pin dua fingerprints B; server registry mengganti key B | Sign/freeze diblok sampai compare ulang; key historis tetap tersedia di proof |
| T-K05 | Revoke key lalu coba sign baru; verifikasi proof historis offline | Sign baru ditolak; signature historis matematis tetap diverifikasi dengan caveat revocation unknown |
| T-K06 | Normal registration mencoba overwrite active key tanpa old-key proof | Ditolak; key-loss recovery route tersendiri dengan recent reauth dan trust reset |
| T-K07 | IndexedDB error/unsupported structured clone/incognito | Onboarding tidak mengklaim persistence berhasil; actionable error |
| T-K08 | Recovery-reset jika diaktifkan; pemegang session tanpa old key | New-key proof+recent reauth wajib; old revoked, fingerprint berubah, old ciphertext tidak dipulihkan |

## 4. Auth challenge-response
| ID | Langkah | Hasil wajib |
| --- | --- | --- |
| T-A01 | Sesi valid, sign stored challenge dengan correct key | Operasi tepat berhasil; challenge konsumsi satu kali |
| T-A02 | Tanpa auth proof / wrong key / signature rusak / key revoked | Ditolak server meskipun Supabase session valid |
| T-A03 | Replay consumed challenge termasuk request paralel identik | Maksimal satu mutation commit; tidak ada state/signature duplikat |
| T-A04 | Challenge expires>120s; ubah nonce/time/user/session/origin | Ditolak, tidak pakai waktu client sebagai authority |
| T-A05 | Challenge untuk freeze dipakai sign, atau body hash diubah | Ditolak action/requestHash mismatch |
| T-A06 | Challenge dari sesi login lain user sama atau user lain | Ditolak session binding/UID mismatch |
| T-A07 | Registration proof mengubah ECDH public key sesudah challenge | Ditolak karena request hash mengikat dua public keys |
| T-A08 | Banyak challenge/request besar, CSRF cross-origin | Rate limit/413/CSRF denial, tanpa event sensitif/log secret |

## 5. Integration, lifecycle dan encrypted sharing
| ID | Langkah | Hasil wajib |
| --- | --- | --- |
| T-I01 | Dua akun nyata A/B buat peminjaman lengkap | Freeze -> A sign -> B decrypt/review/sign -> completed2/2 |
| T-I02 | Missing field, due<=start, user sama, B tanpa registered key |422 dan error UI; tidak ada frozen record parsial |
| T-I03 | B sign sebelum A; A sign untuk B; user C sign | Ditolak, tidak mengubah state |
| T-I04 | A cancel bersamaan dengan B sign | Hanya satu transisi sah; completed tidak dapat cancel; tidak ada stale completed palsu |
| T-I05 | Double sign, stale hash, invitation request ulang, retry timeout | Unique role dan idempotensi tepat; konflik409; tidak overwrite signature |
| T-I06 | DB payload/hash/metadata dimanipulasi pada fixture uji | Client/server re-verification mendeteksi ketidakcocokan, tidak percaya status DB |
| T-I07 | Link invitation dicopy ke C/anon, expired dan consumed | Tidak ada plaintext/akses; B login binding wajib; valid B diarahkan ke detail |
| T-I08 | Revisi setelah signature A | Record baru ID/hash baru; signature lama tidak dipindah; snapshot historis utuh |
| T-I09 | Inspect request DB/sample logs sesudah flow | Hanya header/ciphertext/public keys/signature; plaintext ketentuan/private keys tidak terkirim |
| T-I10 | Network gagal saat freeze/sign/export, refresh dan back button | Feedback benar, tidak fake-success; state server direkonsiliasi |
| T-I11 | Dekripsi content berbeda dari draft cached | Preview dari final decrypted payload; tidak sign bila ketidaksesuaian/hash/key bermasalah |

## 6. RLS dan authorization — cek tersendiri
Gunakan user-scoped JWT A/B/C dan anon **langsung ke Supabase REST/RPC** di luar UI. Ini pemeriksaan wajib yang terpisah dari E2E.

| ID | Langkah | Hasil wajib |
| --- | --- | --- |
| T-R01 | C/anon select agreement/version/signature/audit A-B dengan ID diketahui | Tidak ada data rows, termasuk encrypted rows yang bukan haknya |
| T-R02 | authenticated A langsung insert/update/delete tabel protokol | Denied meski A participant; tidak bypass verifikasi API |
| T-R03 | authenticated memanggil RPC transaksi tanpa backend verification | Execute denied; service role hanya server |
| T-R04 | Ubah owner_id/borrower_id/role/userId lewat API atau data API | Denied atau server derives identity; status dan snapshot tidak berubah |
| T-R05 | Inspect grants/policies, SECURITY DEFINER search_path, direct read challenges/invite hashes | Least privilege, tidak ada auth challenge/token hash exposed |
| T-R06 | Read sebagai A/B, lookup exact account code, C mencoba list email/account directory | A/B dapat data miliknya; lookup minimal rate-limited; direktori/email tidak terbuka |

## 7. Independent verifier — cek tersendiri
| ID | Langkah | Hasil wajib |
| --- | --- | --- |
| T-V01 | Muat verifier, blok seluruh API/network; impor proof final tanpa login | Validitas signature dihitung lokal; tidak membaca DB/status server |
| T-V02 | Jalankan verifier mandiri/CLI dari bundle yang sama tanpa Supabase env | Digest dan signature result sama seperti browser |
| T-V03 | Proof satu signature, duplicate role, signature salah, unsupported schema, PDF arbitrary | Incomplete / invalid / unsupported / unverifiable dibedakan |
| T-V04 | Buat proof baru yang self-consistent memakai key penyerang dan label manusia sama | Signature bisa valid tetapi trust unknown atau pin mismatch; tidak trusted otomatis |
| T-V05 | Oversized, malformed JSON, unknown URL fields, private JWK d | Reject aman, tidak fetch URL, tidak menampilkan secret |
| T-V06 | Pemeriksa tanpa ECDH key vs peserta dengan local ECDH key | Keduanya bisa verify signature; terms terkunci bagi outsider, decrypt peserta sesuai content |
| T-V07 | Receipt time/status DB diganti atau server tidak tersedia | Signature result tidak bergantung receipts; lifecycle/revocation freshness dijelaskan |
| T-V08 | Print/PDF diubah tanpa mengubah proof JSON | Jelaskan PDF bukan signed byte; jangan klaim proof JSON berubah |
| T-V09 | Strict trust pins diambil dari external input, bukan payload | Bundle tidak dapat mendeklarasikan dirinya trusted |

Verifier P0 perlu pure library tanpa network plus entrypoint mandiri/CLI dengan panduan menjalankan. Halaman /verify dapat perlu dimuat awal secara online; bedakan ketersediaan hosting dari independensi algoritma verifikasi. Verifikator yang sumber kodenya kompromi dapat berbohong; uji tidak menghilangkan kebutuhan mempercayai kode verifier.

## 8. Privacy, UI dan demo — cek tersendiri
| ID | Langkah | Hasil wajib |
| --- | --- | --- |
| T-P01 | Inspect console/Network/DB/error logs/devtools inspector | Tidak ada private scalar/Z/AES key/plaintext terms pada server; tidak ada token di log/inspector/proof. Transport sesi Auth yang memang diperlukan tidak direkam; metadata leak didokumentasikan |
| T-P02 | Export proof/print lokal, cek git history/assets | Tidak memuat email, token undangan, full screenshot/sidebar atau PDF kuliah; warning metadata tersedia |
| T-P03 | Isi teks terms dengan HTML/script; proof malicious fields | Dirender sebagai teks atau ditolak; script tidak berjalan; CSP sesuai |
| T-U01 | Desktop1440x900, mobile390x844; keyboard-only | Semua aksi terjangkau, focus/labels benar, status teks, tidak ada overflow halaman |
| T-U02 | Empty/loading/invalid/decrypt fail/key lost/offline/long hash | State jelas, tidak ada tombol dummy atau sukses rekaan |
| T-U03 | Print hasil decrypt, bandingkan isi dengan content canonical | Isi sama, label representasi+ID/version/hash/fingerprints, bukan PAdES claim |
| T-D01 | Rehearsal penuh dengan stopwatch dua profil/browser |<=300 detik, target285; challenge, decrypt,2 signature, independent verify, tamper dan caveat tercakup |

## 9. Release gate dan bukti
- Seluruh P0 pass; tidak ada bypass auth/RLS, signature palsu, replay nonce atau plaintext/key leak yang belum selesai.
- Build produksi, TypeScript strict dan lint pass; dependency advisories resmi diperiksa pada versi yang dipakai.
- Setup README diuji dari clean checkout dengan env placeholder diganti secara lokal, tanpa commit secrets.
- Migrations dan rollback dev tersedia; seed hanya data sintetis.
- Proof fixture asli dan tampered menunjukkan hasil verifier aktual.
- Screenshots/video bukti menggunakan akun sintetis dan inspector publik; tidak merekam secret.
- Naskah demo PRD selesai <=5 menit; video fallback diberi label bila digunakan.
- Hasil pengujian dan limitation nyata dicatat, status README diperbarui hanya berdasarkan evidence.

Deliverable saat ini mencakup dokumen, crop referensi, dan demo lokal parsial. Gate P0 penuh di atas **belum lulus**.
