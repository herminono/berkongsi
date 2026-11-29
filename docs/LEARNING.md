# Walkthrough syntax dan konsep

| Syntax | Penjelasan |
|---|---|
| `Blueprint` | Kelompok route Flask agar file tidak menumpuk. |
| `@auth("merchant")` | Decorator memverifikasi JWT, sesi aktif, dan role. |
| `db.Column(...)` | Membangun kolom dan constraint SQLAlchemy. |
| `db.relationship(...)` | Memudahkan akses objek yang memiliki FK lokal. |
| `db.select(Model).where(Model.id == value)` | Ekspresi ORM dengan parameter terikat; bukan concatenation SQL. |
| `with_for_update()` | PostgreSQL mengunci baris hingga transaksi commit/rollback. |
| `skip_locked=True` | Worker melewati row yang sedang dikunci, sehingga bisa memproses row lain. |
| `flush()` | Mengirim perubahan ke database dalam transaksi, belum commit. |
| `commit()` / `rollback()` | Menyimpan transaksi atau membatalkan semuanya. |
| `UniqueConstraint` | Memastikan kombinasi nilai tidak bisa duplikat meskipun request bersamaan. |
| `CheckConstraint` | Menolak data yang melanggar aturan angka/status. |
| `insert(...).on_conflict_do_nothing()` | PostgreSQL melakukan insert idempotent. |
| `UUID` | ID acak unik. ID yang sulit ditebak tidak menggantikan authorization. |
| `jsonify` | Membentuk HTTP response JSON. |
| `hmac.compare_digest` | Perbandingan secret yang mengurangi timing leakage. |
| `generate_password_hash` | Password hashing dengan salt dari Werkzeug. |
| `jwt.encode(..., algorithm="RS256")` | JWT ditandatangani RSA private key; diverifikasi public key. |
| `Outbox` | Event disimpan satu transaksi bersama perubahan domain dan diproses worker. |
| `FormData` | Browser mengirim file dan field sebagai multipart, termasuk boundary. |
| `useState` | State lokal komponen React. |
| `useEffect` | Sinkronisasi komponen dengan operasi luar, termasuk fetch dan cleanup. |
| `useSyncExternalStore` | React berlangganan session store dalam memory. |
| `async/await` | Menunggu hasil operasi asynchronous tanpa memblokir UI. |
| `?.` / `??` | Mengakses nilai opsional atau memilih fallback jika null/undefined. |
| `...spread` | Menyalin/menggabungkan field objek atau array. |
| `new Set()` | Menyimpan nilai unik, misalnya satu merchant/type checkout. |
| `crypto.randomUUID()` | Idempotency key checkout; backend tetap memvalidasi dan deduplikasi. |

## Belajar per file

Mulai dari auth_service/models.py → logic.py → routes.py → app.py. Lanjutkan marketplace_service/models.py → logic.py → catalogue.py → orders.py. Baca common/core.py untuk decorator dan guard, common/storage.py untuk gambar, common/outbox.py dan manage.py untuk worker. Lanjutkan Reputation, Moderation, Notification dan API Gateway. Di frontend, mulai dari api.js, ui.jsx, Auth.jsx, Marketplace.jsx, Moderation.jsx, dan main.jsx.
