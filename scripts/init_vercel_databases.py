"""Inisialisasi schema staging yang tertera di .env.vercel.local."""
import os  # Environment subprocess.
import subprocess  # Jalankan CLI masing-masing service.
import sys  # Interpreter.
from pathlib import Path  # Root.
from dotenv import dotenv_values  # File konfigurasi staging.
from sqlalchemy import create_engine  # Koneksi media.
from sqlalchemy.engine import make_url  # Validasi URL.
from sqlalchemy.pool import NullPool  # Koneksi singkat.

root = Path(__file__).resolve().parents[1]  # Root proyek.
values = dotenv_values(root / ".env.vercel.local")  # Jangan gunakan .env development.
services = ["auth", "marketplace", "reputation", "moderation", "notifications"]  # Database bisnis.
keys = [s.upper() + "_DATABASE_URL" for s in services] + ["MEDIA_DATABASE_URL"]  # Enam DB.
urls = [make_url(values[k]) for k in keys]  # Parsing; tidak mencetak URI.
if any(u.get_backend_name() != "postgresql" or not u.host or not u.database for u in urls):  # Wajib PostgreSQL.
    raise SystemExit("Configure six PostgreSQL database URLs first.")  # Fail closed.
if len({(u.host, u.port or 5432, u.database) for u in urls}) != len(urls):  # Hindari database yang sama.
    raise SystemExit("Use a separate database for each service and media.")  # Tolak duplikasi.
env = {**os.environ, **{k: v for k, v in values.items() if v is not None}}  # Konfigurasi staging menang.
print("Target databases:", ", ".join(u.database for u in urls))  # Nama database saja.
if input("Confirm staging databases; type INIT STAGING: ") != "INIT STAGING":  # Cegah operasi salah.
    raise SystemExit("Cancelled.")  # Batal.
if "--moderator" in sys.argv:  # Buat moderator jika belum ada.
    subprocess.run([sys.executable, "manage.py", "create-moderator", "auth"], cwd=root, env=env, check=True)  # CLI aman.
else:  # Schema baru.
    for service in services:  # DDL masing-masing.
        subprocess.run([sys.executable, "manage.py", "init-db", service], cwd=root, env=env, check=True)  # Tidak drop tabel.
    engine = create_engine(urls[-1].set(drivername="postgresql+psycopg"), poolclass=NullPool)  # Media engine.
    with engine.begin() as conn:  # Transaction.
        conn.exec_driver_sql((root / "scripts/create_media_table.sql").read_text(encoding="utf-8"))  # DDL media.
    engine.dispose()  # Tutup engine.
    print("Staging schemas initialized.")  # Selesai.
