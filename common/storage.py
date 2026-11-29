"""Validasi dan penyimpanan gambar privat di disk lokal atau S3."""
import hmac  # Menandatangani dan memeriksa tautan sementara.
import re  # Memvalidasi object key.
import time  # Menentukan waktu kedaluwarsa.
from pathlib import Path  # Mengelola path lokal secara aman.
from urllib.parse import urlsplit  # Memvalidasi alamat gateway.
import io  # Menangani byte gambar.
import os  # Membaca konfigurasi cloud.
import logging  # Mencatat jenis error storage tanpa secret.
import warnings  # Mengubah peringatan decoder menjadi error.
import boto3  # Mengakses object storage.
from PIL import Image, ImageOps  # Membaca dan membersihkan gambar.
from common.core import ROOT, APIError, require, new_id  # Memakai validasi umum.

Image.MAX_IMAGE_PIXELS = 16_000_000  # Membatasi jumlah pixel gambar.

LOCAL_PREFIXES = {"products", "qris", "evidence", "reports"}  # Direktori gambar yang diizinkan.
URL_TTL = 300  # Tautan berlaku selama lima menit.
KEY_PATTERN = re.compile(r"[a-z]+/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg")  # Batas format key.

def storage_mode():  # Memilih jenis penyimpanan.
    mode = os.getenv("STORAGE_MODE", "s3").strip().lower()  # Tetap kompatibel dengan konfigurasi lama.
    require(mode in {"local", "s3", "postgres"}, "Invalid storage configuration.", 503)  # Tolak konfigurasi yang salah.
    return mode  # Mengembalikan mode aktif.

def validate_key(key):  # Memvalidasi identifier media.
    require(isinstance(key, str) and KEY_PATTERN.fullmatch(key) and key.split("/")[0] in LOCAL_PREFIXES, "Image not found.", 404)  # Tolak traversal.

def local_path(key):  # Mengubah object key menjadi path aman.
    validate_key(key)  # Validasi nama.
    root = (ROOT / Path(os.getenv("LOCAL_MEDIA_DIR") or "private_media")).resolve()  # Path relatif terhadap root proyek.
    path = root / key  # Menyusun lokasi file.
    require(path.resolve() == path, "Image not found.", 404)  # Tolak symlink yang mengarah ke lokasi lain.
    return path  # Path gambar tervalidasi.

def local_signature(key, expires):  # Membuat HMAC untuk satu gambar dan waktu tertentu.
    secret = os.getenv("LOCAL_MEDIA_SECRET", "")  # Membaca secret bersama semua service.
    require(len(secret) >= 32, "Configure LOCAL_MEDIA_SECRET.", 503)  # Memastikan secret tidak kosong atau pendek.
    return hmac.digest(secret.encode("utf-8"), f"media:v1:{key}:{expires}".encode("utf-8"), "sha256").hex()  # Menghasilkan signature.

def local_base_url():  # Memilih alamat gateway yang dapat diakses browser.
    base = (os.getenv("LOCAL_MEDIA_BASE_URL") or "http://127.0.0.1:8000").rstrip("/")  # Default pengembangan.
    parsed = urlsplit(base)  # Memisahkan bagian URL.
    require(parsed.hostname and (parsed.scheme == "https" or (parsed.scheme == "http" and parsed.hostname in {"localhost", "127.0.0.1"})) and not (parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment), "Invalid LOCAL_MEDIA_BASE_URL.", 503)  # HTTP hanya pada loopback.
    return base  # URL publik gateway tanpa path tambahan.

def authorize_media(key, expires, signature):  # Verifikasi tautan lokal atau PostgreSQL.
    require(storage_mode() in {"local", "postgres"}, "Image not found.", 404)  # Hanya kedua mode.
    validate_key(key)  # Memvalidasi identifier.
    require(isinstance(expires, str) and re.fullmatch(r"[0-9]{1,12}", expires) and isinstance(signature, str) and re.fullmatch(r"[0-9a-f]{64}", signature), "Invalid image link.", 403)  # Membatasi format query.
    require(hmac.compare_digest(local_signature(key, expires), signature), "Invalid image link.", 403)  # Menolak signature palsu.
    now = int(time.time())  # Mengambil waktu server.
    require(now < int(expires) <= now + URL_TTL, "Image link expired.", 403)  # Menolak tautan kedaluwarsa.
def authorized_local_path(key, expires, signature):  # Kompatibilitas akses disk lokal.
    require(storage_mode() == "local", "Image not found.", 404)  # Mode lokal.
    authorize_media(key, expires, signature)  # Validasi HMAC.
    path = local_path(key)  # Path file.
    require(path.is_file(), "Image not found.", 404)  # Memastikan file tersedia.
    return path  # Hanya path yang sudah diotorisasi.

def client():  # Membuat koneksi object storage.
    return boto3.client("s3", endpoint_url=os.getenv("S3_ENDPOINT_URL") or None, region_name=os.getenv("AWS_REGION","us-east-1"))  # Mengambil kredensial dari environment.

def upload_image(file, prefix):  # Mengunggah gambar yang valid.
    require(file is not None and file.filename, "Image required.")  # Memastikan file tersedia.
    suffix = file.filename.rsplit(".",1)[-1].lower()  # Mengambil ekstensi.
    expected = {"png":"PNG","jpg":"JPEG","jpeg":"JPEG"}.get(suffix)  # Menentukan format.
    require(expected is not None, "Only PNG/JPG/JPEG allowed.",415)  # Menolak ekstensi lain.
    require(file.mimetype == ("image/png" if expected=="PNG" else "image/jpeg"), "Invalid image MIME.",415)  # Memeriksa MIME.
    max_bytes = (4 if storage_mode() == "postgres" else 5)*1024*1024  # Sisakan ruang multipart Vercel.
    raw = file.stream.read(max_bytes+1)  # Membatasi byte.
    require(0 < len(raw) <= max_bytes,"Image exceeds upload limit.",413)  # Memeriksa ukuran.
    try:  # Memeriksa isi file.
        with warnings.catch_warnings():  # Mengelola peringatan decoder.
            warnings.simplefilter("error",Image.DecompressionBombWarning)  # Menolak gambar berlebihan.
            with Image.open(io.BytesIO(raw)) as image:  # Membuka gambar.
                require(image.format == expected, "Image format mismatch.",415)  # Memeriksa format aktual.
                image.verify()  # Memeriksa struktur file.
            with Image.open(io.BytesIO(raw)) as image:  # Membuka kembali gambar.
                require(getattr(image,"n_frames",1)==1,"Animated images are not allowed.",415)  # Menolak animasi.
                image = ImageOps.exif_transpose(image).convert("RGB")  # Normalisasi dan hilangkan EXIF.
                image.thumbnail((2400,2400))  # Membatasi dimensi.
                output = io.BytesIO()  # Menyiapkan buffer.
                image.save(output,format="JPEG",quality=88)  # Menghasilkan file bersih.
    except (OSError, ValueError, Image.DecompressionBombError, Image.DecompressionBombWarning):  # Menangani gambar rusak.
        raise APIError("Invalid image.",415) from None  # Menolak file.
    key = f"{prefix}/{new_id()}.jpg"  # Menghasilkan nama objek acak.
    try:  # Menyimpan objek tanpa akses publik.
        if storage_mode() == "postgres":  # Menyimpan JPEG privat dalam BYTEA.
            from common.media_db import store  # Import hanya saat digunakan.
            validate_key(key)  # Validasi nama.
            local_signature(key, 0)  # Validasi secret.
            local_base_url()  # Validasi URL gateway.
            require(len(output.getvalue()) <= 4*1024*1024, "Normalized image too large.", 413)  # Batas response.
            store(key, output.getvalue())  # Simpan JPEG.
        elif storage_mode() == "local":  # Menyimpan pada disk jika dipilih.
            local_signature(key, 0)  # Memvalidasi secret sebelum menulis.
            local_base_url()  # Memvalidasi alamat gateway sebelum menulis.
            path = local_path(key)  # Menentukan tujuan aman.
            path.parent.mkdir(parents=True, exist_ok=True)  # Membuat folder jika belum ada.
            with path.open("xb") as target:  # Membuat file baru tanpa menimpa file lain.
                target.write(output.getvalue())  # Menulis JPEG yang sudah dibersihkan.
        else:  # Mode S3 lama.
            client().put_object(Bucket=os.environ["S3_BUCKET"],Key=key,Body=output.getvalue(),ContentType="image/jpeg",CacheControl="private, no-store")  # Mengirim gambar bersih.
    except APIError:  # Pertahankan error domain.
        raise  # Kembalikan status yang sesuai.
    except Exception as error:  # Menangani storage gagal.
        logging.getLogger(__name__).error("Storage failure: %s", type(error).__name__)  # Aman tanpa URL database.
        raise APIError("Image storage unavailable.",503) from None  # Menolak upload.
    return key  # Menyimpan object key saja.

def signed_url(key):  # Membuat tautan baca sementara.
    if not key:  # Menangani objek kosong.
        return None  # Tidak mengirim URL.
    if storage_mode() in {"local", "postgres"}:  # Tautan sementara untuk storage privat.
        validate_key(key)  # Memeriksa format object key.
        expires = int(time.time()) + URL_TTL  # Menentukan kedaluwarsa.
        signature = local_signature(key, expires)  # Menandatangani tautan.
        return f"{local_base_url()}/media/{key}?expires={expires}&signature={signature}"  # Mengarahkan browser ke gateway.
    return client().generate_presigned_url("get_object",Params={"Bucket":os.environ["S3_BUCKET"],"Key":key},ExpiresIn=300)  # URL berlaku 5 menit.
