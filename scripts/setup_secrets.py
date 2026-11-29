"""Membuat konfigurasi lokal dan kunci RSA unik; tidak menimpa secret yang sudah ada."""
from pathlib import Path  # Lokasi proyek.
import secrets  # Secret acak.
from cryptography.hazmat.primitives.asymmetric import rsa  # RSA.
from cryptography.hazmat.primitives import serialization  # PEM.

root=Path(__file__).resolve().parents[1]  # Root.
env=root/".env"  # File rahasia.
if not env.exists():  # Konfigurasi awal.
    env.write_text((root/".env.example").read_text(),encoding="utf-8")  # Salin template.
keys={"INTERNAL_API_KEY","AUTH_GATEWAY_KEY","MARKETPLACE_GATEWAY_KEY","REPUTATION_GATEWAY_KEY","MODERATION_GATEWAY_KEY","NOTIFICATIONS_GATEWAY_KEY","OTP_SECRET","LOCAL_MEDIA_SECRET"}  # Secret yang disiapkan.
lines=env.read_text().splitlines()  # Muat isi.
if not any(line.startswith("LOCAL_MEDIA_SECRET=") for line in lines):  # Menambahkan secret media pada konfigurasi lama.
    lines.append("LOCAL_MEDIA_SECRET=")  # Siapkan kolom jika belum tersedia.
for i,line in enumerate(lines):  # Periksa tiap baris.
    if "=" in line and line.split("=",1)[0] in keys and not line.split("=",1)[1].strip():  # Secret kosong.
        lines[i]=line.split("=",1)[0]+"="+secrets.token_urlsafe(48)  # Buat secret.
env.write_text("\n".join(lines)+"\n",encoding="utf-8")  # Simpan.
folder=root/"keys"  # Lokasi PEM.
folder.mkdir(exist_ok=True)  # Buat direktori.
private,public=folder/"private.pem",folder/"public.pem"  # Path.
if not private.exists() and not public.exists():  # Buat hanya jika belum ada.
    key=rsa.generate_private_key(public_exponent=65537,key_size=3072)  # RSA.
    private.write_bytes(key.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))  # Simpan privat.
    public.write_bytes(key.public_key().public_bytes(serialization.Encoding.PEM,serialization.PublicFormat.SubjectPublicKeyInfo))  # Simpan publik.
elif not private.exists() or not public.exists():  # Menangani pasangan yang tidak lengkap.
    raise RuntimeError("Incomplete RSA key pair. Restore the missing key manually.")  # Jangan overwrite.
try:  # Membatasi permission pada Unix.
    env.chmod(0o600)  # Private env.
    private.chmod(0o600)  # Private key.
except OSError:  # Windows memakai ACL.
    pass  # Atur ACL secara lokal.
print("Secrets ready. Fill database, SMTP, campus domains and storage settings in .env.")  # Tidak mencetak secret.
