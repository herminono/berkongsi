"""Penyimpanan JPEG privat di PostgreSQL BYTEA, terpisah dari database bisnis."""
import os  # Konfigurasi koneksi.
from functools import lru_cache  # Menggunakan kembali engine.
from sqlalchemy import create_engine, text  # Query parameterized.
from sqlalchemy.engine import make_url  # Parsing URI database.
from sqlalchemy.pool import NullPool  # Hindari koneksi idle di serverless.
from common.core import require  # Validasi aman.

@lru_cache(maxsize=1)  # Satu engine per proses.
def engine():  # Menyiapkan koneksi tanpa pool lokal.
    url = make_url(os.environ["MEDIA_DATABASE_URL"])  # URL rahasia Neon.
    require(url.get_backend_name() == "postgresql", "PostgreSQL media required.", 503)  # Validasi DB.
    return create_engine(url.set(drivername="postgresql+psycopg"), poolclass=NullPool, connect_args={"connect_timeout": 5})  # Engine.

def store(key, content):  # Menyimpan file yang sudah divalidasi.
    with engine().begin() as connection:  # Transaksi dengan commit otomatis.
        connection.execute(text("INSERT INTO media_objects (object_key, content) VALUES (:key, :content)"), {"key": key, "content": content})  # Parameter bind.

def load(key):  # Membaca gambar berdasarkan key tervalidasi.
    with engine().connect() as connection:  # Koneksi singkat.
        value = connection.execute(text("SELECT content FROM media_objects WHERE object_key = :key"), {"key": key}).scalar_one_or_none()  # Parameter bind.
    require(value is not None, "Image not found.", 404)  # Tolak objek hilang.
    return bytes(value)  # Byte JPEG asli.
