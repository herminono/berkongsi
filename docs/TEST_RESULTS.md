# Hasil pengujian paket

## Berhasil dijalankan

- Python: kompilasi sintaks seluruh service, gateway, utilitas, script, dan test.
- `python -m pytest tests/test_static.py tests/test_service_boot.py tests/test_domain.py -q`: **16 passed**. Ada satu warning deprecation dari plugin anyio/pytest.
- Lima Flask service dapat diinisialisasi secara terpisah dengan SQLite untuk smoke test; route publik cocok dengan gateway manifest.
- Gateway: endpoint internal tidak diproksi, method tidak diizinkan ditolak, origin asing dan spoofed header ditolak.
- Upload: ekstensi/MIME/file palsu dan file kosong ditolak; gambar PNG valid dinormalisasi ke JPEG melalui mock S3.
- Stok: reserve, release idempotent, dan allocate pada domain test; order milik buyer lain ditolak.
- `npm run build`: berhasil, menggunakan Vite 6.4.6; ini menguji kompilasi frontend, bukan alur pengguna di browser.
- Tiga file frontend asli dibandingkan byte-per-byte dan identik dengan sumber.

## Belum terverifikasi

- PostgreSQL runtime dan locking dalam transaksi paralel. Server PostgreSQL sementara tidak dapat dijalankan karena izin membuka socket lokal ditolak. SQLite bukan pengganti pengujian concurrency PostgreSQL.
- SMTP sungguhan, pengiriman OTP serta email notifikasi ke penerima.
- Bucket object storage sungguhan, permission bucket dan presigned URL HTTPS.
- Uji E2E semua service pada PostgreSQL melalui gateway, uji browser manual dan skenario dispute/ban dengan order aktif. Test live di tests/test_gateway_live.py belum dijalankan.
- Audit keamanan independen, termasuk fuzz test SQL injection di setiap input, XSS, rate limiting produksi, load test, dependency audit, dan pentest.

Jalankan lagi pengujian sesuai README setelah mengonfigurasi database, SMTP, dan object storage pengembangan. Jangan memasukkan data atau pembayaran sungguhan pada MVP ini.
