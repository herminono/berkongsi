# Security review & integration test plan

## Status

Arsip ini merupakan MVP pengembangan lokal. Uji sintaks, build frontend, dan test yang dilaksanakan dicatat tersendiri di TEST_RESULTS.md. Jangan mengklaim seluruh 99 endpoint teruji hanya dari hasil static check.

## Kontrol utama

- SQL: input melalui validasi tipe, panjang, enum, terikat ORM. Sort/filter menggunakan allowlist ekspresi SQLAlchemy, bukan SQL buatan pengguna. Audit seluruh query saat perubahan kode.
- Upload: extension PNG/JPG/JPEG, MIME, batas 5 MiB, decode format Pillow, pixel limit, re-encode JPEG, object key UUID. Metadata terlepas. Tidak ada jaminan gambar relevan atau tidak mengandung konten berbahaya secara semantik; pemeriksaan moderator tetap diperlukan.
- Auth: password hash salted, OTP random HMAC dengan expiry 10 menit dan maksimal lima percobaan per challenge. Rate limit per IP pada auth. JWT RS256, 10 menit; refresh rotation; replay membatalkan sesi; sesi maksimal 8 jam dan idle 30 menit.
- Session frontend: token dalam memory, hilang pada reload/pagehide; logout mencoba server revocation. Pada browser ditutup/crash, server tidak selalu dapat mengetahui dengan instan; token yang sebelumnya dicuri masih dapat dipakai sampai dicabut/expired. XSS tetap dapat mencuri token dari memory.
- Authorization: role decorator, resource ownership, cross-service introspection, self interaction menggunakan identity_id. Signed links hanya diterbitkan setelah otorisasi, berlaku 5 menit.
- Gateway: explicit method/path allowlist, blok route internal dan header palsu, trusted IP dari koneksi langsung, CORS exact, payload caps; bind loopback dan key terpisah.
- Stock: row lock, transaction, stock CHECK, unique idempotency key, atomic release/allocate, worker expiry.
- Admin: moderator premade, tidak ada endpoint promotion; sanksi didasarkan laporan dan evidence, berlaku semua role identitas; audit dicatat. Jangan gunakan password default.
- SMTP: TLS certificate verification; timeout, retry notification. Tidak log plaintext OTP, tokens, keys.
- React: text interpolation, tanpa dangerouslySetInnerHTML. Signed URL dan product image URL disediakan backend; pertimbangkan CSP dan hostname allowlist.

## Pengujian acceptance wajib (database test, akun test, bukti gambar test)

| Test | Harapan |
|---|---|
| OTP benar, OTP salah, reuse, kadaluarsa, domain tak terdaftar | Hanya challenge valid berhasil; lima kesalahan menolak. |
| Registrasi role moderator, email pribadi atau student email duplikat | Ditolak. |
| Tambah role kedua dari sesi valid | Identitas sama, role berbeda. |
| Login salah role/password, token invalid, refresh replay, logout | Ditolak/revoke. |
| Buyer membuka merchant/moderator route | 403. |
| Buyer lain meminta detail order/evidence | 404. |
| Merchant lain approve/reject/update produk | 404/403. |
| Self cart, wishlist, checkout, report | Ditolak. |
| Search dengan quote dan wildcard; sort di luar allowlist | Tidak dieksekusi sebagai SQL; sort 400. |
| Upload file non-gambar yang diubah ekstensi | Ditolak. |
| Upload JPEG/PNG valid, oversized, animated, corrupted | Hanya yang valid diterima. |
| Dua approval concurrent untuk stok satu | Hanya satu boleh reserve. |
| Multi-produk dengan satu stok kurang | Tidak ada partial reservation, transaksi rollback. |
| Checkout sama dengan idempotency key sama | Order yang sama, tidak duplikat. |
| Deadline terlewat, worker dijalankan dua kali | Reserved kembali tepat sekali. |
| COD, transfer, QRIS | Status dan stock sesuai jalur pembayaran. |
| Rental multi-item, repeat verify | Kembali stok per item tepat sekali; all returned → completed. |
| Review sebelum selesai, duplikat, di luar range | Ditolak. |
| Submit laporan tanpa gambar | Draft, tidak bisa disanksi. |
| Suspend dan ban satu identitas dua role | Kedua sesi tidak valid pada request berikutnya. |
| Retry command setelah network failure | Tidak menggandakan efek. |
| Auth/SMTP/storage gagal | Fail closed, tidak ada success palsu. |
| Outbox sink gagal kemudian pulih | Event retry; deduplikasi di penerima. |
| Akses langsung service tanpa gateway key | 403. |
| Header internal dari browser, route internal | Ditolak. |
| Logout saat refresh masih berjalan | Sesi lokal tidak hidup kembali. |

## Risiko dan pekerjaan tersisa

1. **Deployment:** HTTPS, firewall/private subnet, gateway production, shared Redis rate limiting, security headers dan CSP frontend, trusted reverse proxy; jangan expose port 8001–8005. Shared internal key berarti satu service compromise berpotensi membuka service lain; migrasikan ke service-scoped credentials/mTLS.
2. **OTP:** per-IP limiter belum cukup untuk serangan distributed; per-email cooldown dan attempt cap membantu tetapi perlu rate limit atomik lintas process. Timing forgot-password masih dapat berbeda karena SMTP sinkron. Validasi domain kampus/kebijakan penggunaan email kampus; OTP tidak membuktikan status aktif.
3. **Atomicity & stock:** PostgreSQL runtime concurrency wajib diuji. Order approval menggunakan snapshot harga dan payment method; kebijakan pembatalan jika metode dinonaktifkan perlu disepakati. COD dan bukti pending dapat menahan stok lama; tambahkan SLA dan prosedur dispute. Ban saat transaksi belum selesai memerlukan penyelesaian manual; sistem tidak mengembalikan barang/uang secara otomatis.
4. **Evidence:** gambar valid belum tentu bukti transaksi yang benar. Bukti transfer tidak otomatis memastikan uang masuk. Private signed URL dapat dibagikan sampai expiry; belum ada penghapusan objek orphan, virus scan, retensi atau revokasi link instan. S3 bucket/IAM wajib benar.
5. **Reliability:** SMTP at-least-once dapat mengirim email duplikat; deadline bayar dihitung dari waktu approval, bukan waktu mailbox menerima email. Outbox memerlukan cleanup, dead-letter dan telemetry. Audit adalah catatan aktivitas penting, belum mencakup setiap read request atau anti-tamper tingkat DB.
6. **Privacy:** minimisasi data kampus, bukti pembayaran dan laporan; kebijakan consent, retensi, hak akses, backup terenkripsi. Jangan kirim bukti nyata ke environment test.
7. **Frontend:** UI integrasi merupakan rebuild, bukan patch persis prototype; beberapa daftar belum punya pagination controls, signed URL perlu diminta ulang, countdown tidak mengganti status server, belum ada accessibility audit dan browser end-to-end test.
8. **Dependencies:** lakukan pip-audit / npm audit dan pin versi yang telah divalidasi. Migration formal belum tersedia; gunakan Alembic sebelum schema change.
