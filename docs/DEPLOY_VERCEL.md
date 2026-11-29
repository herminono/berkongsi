# Berkongsi — Vercel staging deployment

**Status:** staging akademik, belum siap transaksi sungguhan. Frontend yang telah dideploy tetap digunakan. Backend: enam project Flask dari repo yang sama, setiap project memilih service lewat BERKONGSI_SERVICE. PostgreSQL BYTEA menggantikan local disk pada mode postgres; local dan S3 tetap tersedia.

## 1. Pasang patch
Backup source lokal. Ekstrak ZIP ke root yang berisi manage.py, requirements.txt, frontend/. Replace hanya file yang ada di patch. Jangan replace .env lokal, keys, private_media atau folder frontend. Jika common/core.py, api_gateway/app.py, auth_service/logic.py, common/storage.py telah dimodifikasi sendiri, merge perubahan penting; patch ini berasal dari salinan terakhir yang tersedia, bukan repo GitHub live. Patch tidak menimpa marketplace_service/logic.py (perbaikan nama merchant) maupun notification_service/routes.py.

Pastikan .gitignore mengandung .env, .env.*, !.env.example, keys/, *.pem, *.key, private_media/, .venv/, .vercel/. Periksa git status dan git ls-files sebelum push. File .env.vercel.* jangan commit. Jika secret pernah di-push, rotasi. Hapus logging yang dapat menampilkan password, token, OTP, payload, atau URL database.

## 2. Frontend
Di frontend/src/api.js, fungsi imageForm: ubah batas 5*1024*1024 menjadi 4*1024*1024 dan teks 5 MiB menjadi 4 MiB. Dalam raw(), ubah AbortSignal.timeout menjadi 110000 jika sebelumnya lebih pendek. Vercel memiliki batas request body default 4,5 MB termasuk multipart; backend postgres memvalidasi maksimal 4 MiB. Tidak ada perubahan UI. Test npm run build. Project frontend tetap Root Directory frontend, preset Vite.

## 3. Siapkan PostgreSQL dan secrets staging
Buat database staging terpisah: bk_stage_auth, bk_stage_marketplace, bk_stage_reputation, bk_stage_moderation, bk_stage_notifications, bk_stage_media. Boleh dalam proyek PostgreSQL yang sama selama kuota mengizinkan. Gunakan URL PostgreSQL+psycopg TLS (misalnya Neon). Jangan memakai database berisi transaksi real selama demo. Database media memiliki tabel media_objects.

PowerShell dari root repo:

    .\.venv\Scripts\Activate.ps1
    python scripts/prepare_vercel_env.py

Script membuat .env.vercel.local dan secret + RSA staging, tidak mengganti .env lokal. Isi kelima DATABASE_URL bisnis, MEDIA_DATABASE_URL, SMTP_USERNAME, SMTP_PASSWORD (App Password), SMTP_FROM, CAMPUS_EMAIL_DOMAINS. Isi FRONTEND_ORIGINS dengan origin frontend sebenarnya; LOCAL_MEDIA_BASE_URL dengan URL gateway staging. Isi lima SERVICE_URL dengan domain production project masing-masing (tahap 4).

Inisialisasi schema database staging:

    python scripts/init_vercel_databases.py

Script meminta konfirmasi INIT STAGING; tidak drop tabel. Buat moderator:

    python scripts/init_vercel_databases.py --moderator

Gunakan password kuat, minimal 10 karakter. Tidak ada password default dalam repo.

## 4. Enam project backend di Vercel
Import repository yang sama untuk enam project. Flask, Root Directory ./ (repository root), bukan folder masing-masing service (common/ diperlukan), build/install/output default Flask. Root app.py adalah WSGI; pyproject.toml menunjuk app:app; .python-version menetapkan 3.13. Frontend terpisah tetap Vite.

Contoh nama: berkongsi-api, berkongsi-auth, berkongsi-marketplace, berkongsi-reputation, berkongsi-moderation, berkongsi-notifications. Domain bisa berbeda. Catat domain production HTTPS sebenarnya dari setiap project, bukan deployment preview atau localhost. Jika project belum terbentuk, gunakan nama yang tersedia; setelah terbentuk, koreksi domain dan redeploy. Semua project memakai branch main.

Isi .env.vercel.local dengan domain sebenarnya, lalu jalankan:

    python scripts/prepare_vercel_env.py --split

Script membuat .env.vercel.gateway, .env.vercel.auth, .env.vercel.marketplace, .env.vercel.reputation, .env.vercel.moderation, .env.vercel.notifications. Import nilai hanya ke Settings → Environment Variables project yang sesuai (Production). Jangan commit file-file ini. Private JWT hanya Auth, SMTP hanya Notification, media credentials hanya Marketplace, Moderation, Gateway.

Deploy lima service lalu Gateway. Setiap project /health harus mengembalikan service yang tepat (gateway bernama api_gateway); ini hanya liveness. Deployment protection yang menahan automation dapat menghalangi panggilan antar-backend; gunakan domain production yang dapat diakses sesuai konfigurasi staging dan pertahankan guard X-Internal-Key/X-Gateway-Key. Jika Vercel mendeteksi multi-service, pilih Flask standalone, bukan Services preset.

## 5. Hubungkan frontend
Vercel frontend: VITE_API_URL ke HTTPS gateway tanpa slash akhir. FRONTEND_ORIGINS harus cocok dengan domain frontend. LOCAL_MEDIA_BASE_URL juga sama dengan gateway. Redeploy frontend. Jangan masukkan secret backend ke frontend.

## 6. Worker demo
Vercel Hobby cron sekali sehari: tidak memenuhi notifikasi cepat/release stok tepat waktu tanpa request. Patch menambahkan cron harian /_maintenance per project, serta expiry lazy pada akses katalog/order/cart/wishlist; payment deadline satu jam tetap di server. Untuk demo, jalankan runner pada laptop dengan API tetap berjalan di Vercel:

    .\.venv\Scripts\Activate.ps1
    python scripts/run_remote_maintenance.py

Runner memanggil handler terproteksi CRON_SECRET tiap sekitar 30 detik setelah batch selesai. Hentikan setelah demo. Untuk operasi 24/7, butuh scheduler/worker tepercaya yang memanggil endpoint tiap menit atau queue yang andal. Endpoint hanya menerima Bearer CRON_SECRET, bukan JWT user. Status 200 bukan jaminan seluruh email terkirim (retry tercatat).

## 7. Test
- Health semua service dan gateway.
- GET /marketplace/categories dari gateway; direct internal tanpa key -> 403, dari gateway path internal -> 404.
- Registrasi, dua OTP, login, role kedua, logout.
- Upload PNG/JPG atau gambar palsu, bukti pembayaran/laporan sintetis. Query media_objects: SELECT count(*), sum(octet_length(content)) FROM media_objects;
- Signed URL valid, unsigned, tampered, expired; URL valid 5 menit, bisa dipakai hingga expiry meski logout.
- Stock, self transaction, deadline, expiry, review, ban, audit, notifikasi (runner aktif).
- Tes lokal: python -m pytest -q tests/test_domain.py tests/test_static.py tests/test_service_boot.py tests/test_local_storage.py tests/test_vercel_patch.py

## Limitasi
- Storage postgres belum diuji terhadap Neon live; test memakai mock media dan factory lokal. Foto lokal lama tidak otomatis dimigrasi. Gunakan database staging kosong atau migrasi terkontrol. Media commit terpisah dari bisnis, sehingga bisa meninggalkan objek yatim; belum ada garbage collection.
- Cron harian tidak memenuhi SLA 1 jam secara mandiri; runner hanya demo. Deadline dihitung sejak approval sesuai implementasi asli, bukan waktu email diterima. Expiry lazy batch 50.
- Rate limiter memory per instance tidak konsisten lintas serverless; sebelum production pakai shared storage seperti Redis, uji IP forwarding dan concurrent requests.
- JWT keys Base64 adalah encoding, bukan enkripsi. Token lokal lama tidak berlaku dengan kunci baru.
- SMTP, limit provider, runtime Vercel, real DB locking dan E2E perlu diuji live. Tidak ada perubahan desain frontend.
- Hobby untuk penggunaan personal/nonkomersial. Jangan gunakan demo untuk transaksi real sebelum uji keamanan dan kesiapan operasional.

Sumber: https://vercel.com/docs/frameworks/backend/flask ; https://vercel.com/docs/functions/limitations ; https://vercel.com/docs/cron-jobs ; https://vercel.com/docs/plans/hobby
