"""Pengujian akses gambar lokal tanpa PostgreSQL atau S3."""
import io  # Buffer gambar.
from urllib.parse import urlsplit, parse_qs, urlencode  # Membaca URL sementara.
import pytest  # Test runner.
from PIL import Image  # Membuat gambar uji.
from werkzeug.datastructures import FileStorage  # Simulasi upload.
from common import storage  # Penyimpanan.
from common.core import PORTS, APIError  # Konfigurasi gateway.
from api_gateway.app import create_app  # Factory gateway.

@pytest.fixture
def local(monkeypatch, tmp_path):  # Menyiapkan lingkungan terisolasi.
    monkeypatch.setenv("STORAGE_MODE", "local")  # Tidak memakai S3.
    monkeypatch.setenv("LOCAL_MEDIA_DIR", str(tmp_path))  # Folder sementara.
    monkeypatch.setenv("LOCAL_MEDIA_SECRET", "s" * 48)  # Secret khusus pengujian.
    monkeypatch.setenv("LOCAL_MEDIA_BASE_URL", "http://127.0.0.1:8000")  # Gateway lokal.
    monkeypatch.setenv("INTERNAL_API_KEY", "i" * 48)  # Key internal.
    for service in PORTS:  # Semua service.
        monkeypatch.setenv(f"{service.upper()}_GATEWAY_KEY", service + "k" * 48)  # Key terpisah.
    app = create_app({"TESTING": True, "RATELIMIT_ENABLED": False})  # App test.
    return tmp_path, app.test_client()  # Disk dan client.

def image_upload(prefix):  # Mengunggah PNG kecil.
    buf = io.BytesIO()  # Buffer.
    Image.new("RGB", (64, 64), "green").save(buf, "PNG")  # Gambar asli.
    buf.seek(0)  # Reset stream.
    return storage.upload_image(FileStorage(stream=buf, filename="test.png", content_type="image/png"), prefix)  # Unggah.

@pytest.mark.parametrize("prefix", sorted(storage.LOCAL_PREFIXES))  # Semua jenis media.
def test_local_upload_and_read(local, prefix):  # Upload dan baca tautan valid.
    root, client = local  # Ambil lingkungan.
    key = image_upload(prefix)  # Unggah.
    assert (root / key).is_file()  # File disimpan pada disk.
    url = urlsplit(storage.signed_url(key))  # Buat tautan.
    response = client.get(url.path + "?" + url.query)  # Akses file.
    assert response.status_code == 200  # Berhasil.
    assert response.mimetype == "image/jpeg"  # PNG dibersihkan menjadi JPEG.
    assert response.headers["Cache-Control"] == "no-store"  # Hindari cache publik.
    assert Image.open(io.BytesIO(response.data)).format == "JPEG"  # Isi valid.
    assert client.get(url.path).status_code == 403  # Blok tanpa signature.

def test_tamper_expiry_and_traversal(local, monkeypatch):  # Tolak manipulasi URL.
    _, client = local  # Client uji.
    monkeypatch.setattr(storage.time, "time", lambda: 1000)  # Jam terkendali.
    key = image_upload("evidence")  # Bukti privat.
    url = urlsplit(storage.signed_url(key))  # URL valid.
    query = parse_qs(url.query)  # Query.
    assert client.get(url.path + "?" + url.query).status_code == 200  # Valid.
    assert client.get(url.path + "?" + url.query + "&expires=1300").status_code == 403  # Duplikat query.
    query["expires"] = ["1301"]  # Manipulasi waktu.
    assert client.get(url.path + "?" + urlencode(query, doseq=True)).status_code == 403  # Signature gagal.
    other_key = image_upload("evidence")  # Objek lain.
    assert client.get("/media/" + other_key + "?" + url.query).status_code == 403  # Signature terikat ke key.
    with pytest.raises(APIError):  # Path berbahaya.
        storage.local_path("../.env")  # Tolak traversal.
    monkeypatch.setattr(storage.time, "time", lambda: 1301)  # Sesudah kedaluwarsa.
    assert client.get(url.path + "?" + url.query).status_code == 403  # Tautan tidak valid.
    monkeypatch.setenv("STORAGE_MODE", "s3")  # Mode lama.
    assert client.get(url.path + "?" + url.query).status_code == 404  # Endpoint lokal dinonaktifkan.

def test_invalid_image(local):  # Memastikan mode lokal tetap validasi isi gambar.
    root, _ = local  # Disk lokal.
    with pytest.raises(APIError):  # Gambar palsu.
        storage.upload_image(FileStorage(stream=io.BytesIO(b"fake"), filename="fake.png", content_type="image/png"), "reports")  # Tolak file palsu.
    assert not list(root.rglob("*.jpg"))  # Tidak ada file tersimpan.
