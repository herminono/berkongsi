"""Buat file staging lokal, lalu pisahkan konfigurasi per project tanpa membocorkan secret."""
import base64  # Encode kunci RSA untuk env.
import secrets  # Secret acak.
import sys  # Argumen CLI.
from pathlib import Path  # Lokasi file.
from dotenv import dotenv_values  # Parsing dotenv.
from cryptography.hazmat.primitives.asymmetric import rsa  # RSA.
from cryptography.hazmat.primitives import serialization  # Format PEM.

root = Path(__file__).resolve().parents[1]  # Root proyek.
target = root / ".env.vercel.local"  # File privat, tidak menimpa .env lokal.
names = ["AUTH", "MARKETPLACE", "REPUTATION", "MODERATION", "NOTIFICATIONS"]  # Service.
if not target.exists():  # Hanya generate sekali.
    values = dict(dotenv_values(root / "docs" / "vercel-env.example"))  # Template.
    for name in ["INTERNAL_API_KEY", "OTP_SECRET", "LOCAL_MEDIA_SECRET", "CRON_SECRET"] + [n + "_GATEWAY_KEY" for n in names]:  # Secret.
        values[name] = secrets.token_urlsafe(48)  # Nilai unik.
    key = rsa.generate_private_key(public_exponent=65537, key_size=3072)  # Pasangan RSA staging.
    values["JWT_PRIVATE_KEY_B64"] = base64.b64encode(key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())).decode()  # Private PEM.
    values["JWT_PUBLIC_KEY_B64"] = base64.b64encode(key.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)).decode()  # Public PEM.
    target.write_text("\n".join(f"{k}={v or ''}" for k, v in values.items()) + "\n", encoding="utf-8")  # Simpan tanpa menampilkan secret.
    target.chmod(0o600)  # Permisi file pada Unix (Windows memakai ACL).
    print("Created .env.vercel.local. Fill database URLs, service URLs and SMTP before --split.")  # Instruksi.
    raise SystemExit(0)  # Selesai.
if "--split" not in sys.argv:  # Hindari menimpa staging.
    print(".env.vercel.local already exists. Edit it, then run with --split.")  # Instruksi.
    raise SystemExit(0)  # Selesai.
values = dict(dotenv_values(target))  # Konfigurasi staging.
required = ["INTERNAL_API_KEY", "OTP_SECRET", "LOCAL_MEDIA_SECRET", "CRON_SECRET", "MEDIA_DATABASE_URL", "JWT_PRIVATE_KEY_B64", "JWT_PUBLIC_KEY_B64", "FRONTEND_ORIGINS", "LOCAL_MEDIA_BASE_URL", "CAMPUS_EMAIL_DOMAINS", "SMTP_HOST", "SMTP_PORT", "SMTP_USERNAME", "SMTP_PASSWORD", "SMTP_FROM"] + [n + suffix for n in names for suffix in ["_DATABASE_URL", "_GATEWAY_KEY", "_SERVICE_URL"]]  # Wajib.
missing = [name for name in required if not values.get(name) or "YOUR-" in values[name] or "USER:PASSWORD@HOST" in values[name]]  # Cek placeholder.
if missing:  # Konfigurasi belum lengkap.
    raise SystemExit("Fill these variables: " + ", ".join(missing))  # Hanya nama.
common = {"INTERNAL_API_KEY", "CRON_SECRET", "RATELIMIT_STORAGE_URI"} | {n + "_SERVICE_URL" for n in names}  # Komunikasi bersama.
media = {"STORAGE_MODE", "MEDIA_DATABASE_URL", "LOCAL_MEDIA_BASE_URL", "LOCAL_MEDIA_SECRET"}  # Hanya pemilik media.
for role in ["GATEWAY"] + names:  # Konfigurasi per project.
    fields = common.copy()  # Field bersama.
    if role == "GATEWAY":  # Gateway membaca semua gateway key.
        fields |= {n + "_GATEWAY_KEY" for n in names} | {"FRONTEND_ORIGINS"} | media  # Gateway.
    else:  # Business service.
        fields |= {role + "_DATABASE_URL", role + "_GATEWAY_KEY"}  # Database sendiri.
    if role in {"MARKETPLACE", "MODERATION"}:  # Upload gambar.
        fields |= media  # Akses storage.
    if role == "AUTH":  # Hanya Auth menandatangani JWT dan OTP.
        fields |= {"OTP_SECRET", "CAMPUS_EMAIL_DOMAINS", "JWT_PRIVATE_KEY_B64", "JWT_PUBLIC_KEY_B64"}  # Secret auth.
    if role == "NOTIFICATIONS":  # Hanya Notification mengirim email.
        fields |= {"SMTP_HOST", "SMTP_PORT", "SMTP_USERNAME", "SMTP_PASSWORD", "SMTP_FROM"}  # SMTP.
    path = root / (".env.vercel." + role.lower())  # File privat.
    content = "BERKONGSI_SERVICE=" + role.lower() + "\n" + "\n".join(f"{k}={values.get(k) or ''}" for k in sorted(fields)) + "\n"  # Format env.
    path.write_text(content, encoding="utf-8")  # Tulis konfigurasi.
    path.chmod(0o600)  # Batasi izin Unix.
    print("Prepared", path.name)  # Jangan cetak isi.
