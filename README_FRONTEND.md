# Bekongsi — revisi frontend berdasarkan desain asli

Versi pengganti folder `frontend/` pada ZIP Berkongsi sebelumnya. Tidak ada perubahan backend, database, konfigurasi SMTP atau object storage. Jangan menghapus .env root dan keys root.

## Instalasi (Windows / PowerShell)

1. Hentikan frontend lama (Ctrl+C pada terminal Vite).
2. Dari folder utama proyek, ganti nama folder lama dengan `Rename-Item frontend frontend_lama` (backup).
3. Ekstrak ZIP ini di folder utama proyek sehingga folder baru bernama `frontend`.
4. Buka terminal baru di folder utama:
   ```powershell
   cd frontend
   Copy-Item .env.example .env
   npm ci
   npm run dev
   ```
5. Backend sebelumnya tetap dijalankan di terminal lain dengan `python scripts/run_local.py` dari root, menggunakan virtual environment Python yang benar.
6. Buka http://127.0.0.1:5173. Gateway harus berjalan pada http://127.0.0.1:8000. Bila URL berbeda, ubah `frontend/.env` dan restart Vite.

## Yang dipertahankan

- Source komponen JSX asli (welcome, ilustrasi original, header/logo, bottom navigation mobile, buyer/merchant/moderator hero, kartu produk, pencarian, detail produk, form pembuatan listing, footer, about dan terms).
- `src/original.css` identik byte-for-byte dengan `styles.css` yang dikirimkan pengguna.
- Palet #568203 dan #FFF8B9 serta Google Fonts Nunito dan Fredoka.
- Konfigurasi Tailwind asli dipindahkan dari script CDN ke Tailwind lokal untuk build Vite. React dibundel lokal; Babel standalone/CDN tidak diperlukan.
- Menu appearance dan bahasa seperti desain awal (terjemahan Bahasa Indonesia masih parsial seperti prototype).

## Perubahan fungsi yang diperlukan untuk API

- Email pribadi + role untuk login; email pribadi dan kampus dengan dua OTP pada registrasi sesuai kontrak Auth Service. Forgot password dengan email pribadi dan role.
- Pengguna membuat role kedua dari profil, tanpa OTP kampus ulang. Staff access memakai login moderator yang nyata, bukan akun lokal/dummy.
- Katalog berasal dari API; tiga kategori sesuai backend, filter kampus, harga, kategori, tipe, sorting rating, harga, campus dan kategori.
- Cart, wishlist, checkout terpisah, order multi-item satu merchant dan satu listing type; rental memakai harga per hari. Pembayaran rekening/QRIS/COD; countdown, bukti gambar, verifikasi, pengembalian rental, rating sesudah selesai, dispute dan pengarsipan history.
- Kelola katalog (stok tersedia/reserved, harga, hide/reactivate), metode pembayaran, statistik pesanan, notifikasi, dua arah review dan laporan.
- Moderator: dashboard, daftar buyer dan merchant beserta rating, filter akun, laporan, bukti, investigasi, suspend/ban berbasis laporan, audit dan dispute resolution.
- JWT/refresh token disimpan dalam memori, tidak di localStorage. Logout memakai API; menutup halaman menghapus token di frontend (revokasi server pada browser close tidak dapat dijamin).
- Hanya file PNG/JPG/JPEG sampai 5 MiB yang boleh dikirim melalui validasi frontend; backend tetap harus memvalidasi isi.

## Batasan kontrak API

- Nama merchant belum dikirim endpoint katalog versi backend ini. Frontend menampilkan nama merchant sendiri, atau label "Campus merchant" dan ID pendek untuk merchant lain; bukan nama palsu. Untuk nama merchant asli, backend perlu menambahkan field yang aman.
- Kota/provinsi produk, pengeditan nomor WhatsApp/foto profil, push browser, login activity personal, custom categories, dan rental per jam/minggu/bulan tidak memiliki endpoint pada kontrak backend sekarang. Kontrol demo yang dulu hanya mengubah state lokal telah dihapus/diubah sehingga tidak mengklaim sukses palsu. Kampus produk ditentukan dari email kampus terverifikasi; harga rental per hari.
- Filter rentang harga bekerja pada batch hasil API yang dimuat; filter nama produk/kampus/category serta sort didukung API. Frontend menampilkan pagination batch. Beberapa daftar masih mengikuti limit backend.
- Suspend/ban dilakukan lewat report, bukan ban tanpa penyelidikan. Tombol pada daftar akun membuka laporan terkait.
- Font eksternal masih perlu akses ke Google Fonts; placeholder kontak, isi Terms & Conditions dan kebijakan prototype asli perlu ditinjau sebelum publikasi.
- Tampilan baru untuk workflow yang belum ada didesain mengikuti komponen asli, tetapi bukan klaim pixel-identical untuk seluruh halaman yang menampilkan data nyata.

## Validasi

- `npm run build` berhasil.
- Validasi binding JavaScript/JSX seluruh modul berhasil.
- Lima smoke test DOM dengan gateway simulasi berhasil: guest desktop/mobile, buyer login + request checkout, merchant login + form listing, moderator login + daftar akun.
- Stylesheet asli diperiksa menggunakan cmp, identik.
- Browser Chromium nyata tidak tersedia di lingkungan pengujian; tampilan visual lintas-browser dan semua alur live PostgreSQL + SMTP + S3 belum diverifikasi.
- Build memberi warning selector CSS escape ganda pada stylesheet asli; stylesheet dipertahankan untuk menjaga desain.

Opsional reproduksi smoke test (fetch dimock, tidak mengirim request sungguhan):
```powershell
npm ci
npm run build
npm install --no-save --package-lock=false jsdom@26
node tests/smoke.cjs
```

Tidak ada credential sungguhan di paket ini. `npm ci` biasa sudah cukup untuk menjalankan frontend.
