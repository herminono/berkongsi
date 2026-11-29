# Berkongsi — campus marketplace

Berkongsi memfasilitasi transaksi secondhand dan rental antar mahasiswa. Buyer bisa menyimpan cart/wishlist, meminta pesanan multi-produk dari satu merchant dan satu jenis transaksi, mengunggah bukti, dan memberi rating. Merchant mengelola inventaris, approval dan verifikasi bukti. Moderator memeriksa laporan, melakukan investigasi, menonaktifkan seluruh role satu identitas, dan melihat audit trail.

## Status arsip

Ini adalah **rekonstruksi terintegrasi** berdasarkan rancangan pada percakapan, bukan salinan verbatim setiap potongan kode lama. Frontend asli pengguna (`Bekongsi v2.zip`) disimpan tanpa modifikasi dalam `frontend_original/`. Implementasi React baru yang menggunakan API sebenarnya berada di `frontend/`, dengan palet asli avocado/cream. Tidak ada data dummy yang dianggap transaksi asli.

- Lima service Flask, lima database PostgreSQL, gateway Flask.
- 29 tabel fisik awal (termasuk 5 outbox per-service); berbeda dari inventaris konseptual 31 tabel sebelumnya.
- 99 deklarasi method/path menurut source, termasuk health lokal dan endpoint internal; 82 route method/path service yang diizinkan gateway.
- Instalasi tanpa Docker.
- S3-compatible object storage privat dipilih untuk implementasi ini (bukan Cloudinary); dapat menggunakan provider S3-compatible yang mendukung presigned HTTPS URL.
- **Belum production-ready**. Jangan menggunakan akun nyata, bukti transaksi nyata, atau pembayaran nyata sebelum semua tes dan pengamanan diselesaikan.

Dokumen: [ERD dan arsitektur](docs/ARCHITECTURE.md), [endpoint lengkap](docs/ENDPOINTS.md), [panduan keamanan dan pengujian](docs/SECURITY.md), [syntax tutorial](docs/LEARNING.md).

## 1. Teknologi dan struktur

```text
Berkongsi/
  auth_service/          identitas, role, OTP, JWT, sesi
  marketplace_service/   produk, stok, cart/wishlist, order, evidence
  reputation_service/    rating dan review
  moderation_service/    report, investigasi, command, audit
  notification_service/  SMTP dan in-app notification
  api_gateway/           allowlist, routing, CORS, rate limit
  common/                utilitas Flask, ORM, storage dan outbox
  frontend/              Vite + React terintegrasi
  frontend_original/     prototype asli (tidak terhubung API)
  scripts/               setup, schema & runner
  tests/                 pemeriksaan source dan smoke test
  docs/                  dokumentasi
  manage.py              CLI service
  requirements.txt       dependensi Python bersama
  .env.example           template konfigurasi
```

Setiap service dijalankan di proses tersendiri dan mempunyai database sendiri; `common/` berisi kode bersama, bukan database bersama. Satu venv mempermudah setup lokal; tidak wajib memakai venv terpisah untuk setiap proses.

## 2. Persiapan Windows / PowerShell

Install Python 3.12 atau 3.13, PostgreSQL, dan Node.js yang kompatibel dengan Vite 6. Ekstrak ZIP, buka folder Berkongsi di VS Code.

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python scripts/setup_secrets.py
```

Jika Python 3.13 tidak tersedia, gunakan `py -3.12` atau `python`. Script membuat `.env` dan kunci RSA lokal, tidak mencetak atau menimpa secret terisi.

## 3. PostgreSQL

Buat lima database terpisah melalui pgAdmin atau:

```powershell
psql -U postgres -d postgres -f scripts/create_databases.sql
```

Jalankan hanya sekali untuk database baru. Jika memakai Neon, buat lima database dan isi connection string masing-masing. Gunakan user database dengan privilege minimum, bukan superuser untuk production. Edit lima `*_DATABASE_URL` di `.env`, URL-encode password yang mengandung karakter khusus. SSL untuk database remote sesuai provider.

```powershell
python manage.py init-db auth
python manage.py init-db marketplace
python manage.py init-db reputation
python manage.py init-db moderation
python manage.py init-db notifications
```

Perintah ini membuat schema awal tanpa menghapus tabel. Untuk perubahan schema di masa depan, gunakan Alembic/Flask-Migrate; `create_all()` bukan migration.

## 4. OTP dan SMTP

Isi `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM` dengan kredensial SMTP provider (STARTTLS). Gunakan akun/email pengembangan. Jangan pasang password SMTP pada frontend.

Edit `CAMPUS_EMAIL_DOMAINS` dengan domain student email exact yang benar-benar diizinkan dan telah dikonfirmasi. Delapan kode kampus UI, UGM, ITB, UNHAS, UNPAD, ITS, USU, UNY sudah tersedia. Template mengisi contoh UGM dan menolak kampus lain sampai daftar domain disetujui; jangan menganggap semua alamat berakhiran .ac.id adalah mahasiswa aktif. OTP membuktikan kontrol mailbox saat registrasi, bukan bukti status mahasiswa aktif secara berkelanjutan. Registrasi mengirim OTP email pribadi dan kampus; role tambahan tidak mengirim OTP kampus lagi.

## 5. Object storage

Buat bucket privat (blok public access), isi `S3_BUCKET`, `S3_ENDPOINT_URL` jika provider non-AWS, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, dan `AWS_SECRET_ACCESS_KEY`. Batasi IAM credential pada bucket yang dibutuhkan. Provider harus mendukung presigned URL HTTPS; cek billing dan budget sebelum memakai cloud. File gambar divalidasi, didecode, diperkecil dan re-encode JPEG, tanpa EXIF. PostgreSQL menyimpan object key saja. Bukti pribadi diberikan melalui presigned URL dengan TTL 5 menit setelah authorization. URL yang sudah diterbitkan dapat dipakai sampai expiry. Jangan gunakan bucket publik untuk bukti.

## 6. Moderator

```powershell
python manage.py create-moderator auth
```

Masukkan email pribadi moderator dan password kuat minimal 10 karakter saat diminta. Akun dibuat satu kali melalui CLI; tidak ada public register moderator. Login menggunakan role moderator dan email tersebut. Password awal `pwmod` dari spesifikasi lama sengaja tidak dimasukkan karena terlalu lemah dan sudah pernah dibagikan di percakapan.

## 7. Menjalankan stack

Terminal pertama (di root):

```powershell
python scripts/run_local.py
```

Script menyalakan kelima API, gateway dan worker background. Gateway port 8000, Auth 8001, Marketplace 8002, Reputation 8003, Moderation 8004, Notification 8005. Semuanya bind loopback. Ctrl+C menghentikan stack.

Alternatif: `python manage.py serve auth` dan perintah serupa untuk tiap service; worker wajib dijalankan juga menggunakan `python manage.py worker marketplace` dan service lain.

Terminal kedua:

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

Jika `package-lock.json` tidak ada, jalankan `npm install`. Buka http://127.0.0.1:5173. Health gateway: http://127.0.0.1:8000/health. Browser hanya berkomunikasi dengan gateway. Tidak perlu mengaktifkan CORS permissive.

## 8. Alur transaksi

1. Buyer pilih produk satu merchant (secondhand atau rental; tidak dicampur), metode bayar, dan jadwal rental bila diperlukan.
2. Merchant approve: available_stock berkurang, reserved_stock bertambah, deadline +1 jam saat approval tercatat di server.
3. Buyer upload transfer/QRIS atau konfirmasi COD dalam jendela pembayaran. Untuk COD, dokumentasi serah terima fisik diverifikasi dan stok keluar pada verifikasi itu.
4. Merchant verifikasi pembayaran → reserved_stock berkurang (stok fisik keluar).
5. Buyer upload serah terima; merchant verifikasi. Secondhand selesai. Rental berlanjut sampai seluruh item dikembalikan dan diverifikasi; stok kembali tersedia.
6. Kedua pihak dapat memberi satu review setelah status completed.
7. Jika deadline bayar terlewat sebelum submission, worker mengembalikan reservasi sekali. Deadline dihitung dari approval server, bukan waktu email benar-benar diterima; SMTP delivery asinkron mungkin terlambat. Prioritaskan pemberitahuan dalam UI dan kebijakan kompensasi sebelum pilot.
8. Bukti ditolak sebelum deadline dapat dikirim ulang. Validasi akhir selalu di server.
9. Laporan dibuat sebagai draft sampai ada gambar. Moderator menginvestigasi dan mencatat keputusan. Ban/suspend mencabut seluruh sesi role identitas. Dispute terpisah dari report.

## 9. Testing

```powershell
python -m unittest discover -s tests -p test_static.py -v
python -m compileall -q common auth_service marketplace_service reputation_service moderation_service notification_service api_gateway
```

Untuk smoke test gateway lokal (stack test harus sudah berjalan, database bukan production):

```powershell
$env:BERKONGSI_RUN_LIVE="1"
python -m pytest tests/test_gateway_live.py -v
```

Frontend:

```powershell
cd frontend
npm run build
```

Lihat docs/SECURITY.md untuk cakupan tes dan batasan. Tidak ada jaminan bebas kerentanan hanya karena syntax/build berhasil.

## 10. Pengembangan berikutnya

- Migration yang versioned dan integration tests dengan PostgreSQL, SMTP test server, dan object storage test bucket.
- Redis untuk rate limit yang konsisten lintas worker/process; TLS dan jaringan privat, secret manager.
- Pencarian katalog, pagination seluruh list, penghapusan orphan media, retensi data, observability, backup dan recovery.
- Penanganan dispute untuk akun banned dengan barang masih berada di luar, alur refund manual dan SLA approval/COD/merchant verification.
- Konfirmasi identitas mahasiswa berkelanjutan bila dibutuhkan; syarat penggunaan dan perlindungan data.
