"""Logika password, OTP, JWT, dan sesi."""
import base64  # Membaca PEM dari environment serverless.
import os  # Membaca kunci.
import secrets  # Membuat token acak.
import hashlib  # Hash refresh token.
import hmac  # HMAC OTP.
import re  # Validasi email.
import json  # Membaca allowlist kampus.
from datetime import timedelta  # Menghitung deadline.
from pathlib import Path  # Membaca RSA PEM.
import jwt  # Memverifikasi JWT.
from werkzeug.security import generate_password_hash, check_password_hash  # Password hashing.
from common.core import db, require, utcnow, uid, serialize, string, ROOT, APIError  # Fungsi umum.
from auth_service.models import Account, Identity, Session, UsedRefresh  # Model Auth.

UNIVERSITIES = {"UI":"Universitas Indonesia","UGM":"Universitas Gadjah Mada","ITB":"Institut Teknologi Bandung","UNHAS":"Universitas Hasanuddin","UNPAD":"Universitas Padjadjaran","ITS":"Institut Teknologi Sepuluh Nopember","USU":"Universitas Sumatera Utara","UNY":"Universitas Negeri Yogyakarta"}  # Kampus awal.
DUMMY_HASH = generate_password_hash("not-a-real-account")  # Mengurangi timing enumeration.

def email_value(value):  # Memvalidasi email.
    value = string(value,"email",3,254).lower()  # Normalisasi.
    require(re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+",value) is not None,"Invalid email.")  # Validasi dasar.
    return value  # Email terstandardisasi.

def campus(email):  # Menentukan kampus berdasarkan daftar domain exact.
    domains = json.loads(os.environ.get("CAMPUS_EMAIL_DOMAINS","{}"))  # Allowlist admin.
    domain = email.split("@")[-1]  # Domain email.
    for code, allowed in domains.items():  # Memeriksa kampus.
        if code in UNIVERSITIES and domain in allowed:  # Memeriksa exact match.
            return code  # Mengembalikan kampus.
    raise APIError("Unsupported student email domain.")  # Menolak domain lain.

def password_value(value):  # Memvalidasi password tanpa trim.
    require(isinstance(value,str) and 10 <= len(value) <= 128 and "\x00" not in value,"Password must have 10–128 characters.")  # Batas password.
    return value  # Mengembalikan password asli.

def digest(token):  # Menghasilkan hash token.
    return hashlib.sha256(token.encode()).hexdigest()  # SHA256 untuk token acak berentropi tinggi.

def otp_hash(challenge_id, code, kind):  # Membuat HMAC OTP.
    return hmac.new(os.environ["OTP_SECRET"].encode(),f"{challenge_id}:{kind}:{code}".encode(),hashlib.sha256).hexdigest()  # Mengikat OTP ke challenge.

def otp_code():  # Membuat kode acak.
    return f"{secrets.randbelow(1000000):06d}"  # Enam digit termasuk nol.

def user_dict(account):  # Membuat data akun aman.
    identity = account.identity  # Mengambil identitas.
    return {"id":account.id,"identity_id":identity.id,"role":account.role,**serialize(identity,"full_name","email","student_email","city","university","status","suspended_until"),"university_id":identity.university,"status":"active" if active(identity) else identity.status}  # Menyusun profil.

def active(identity):  # Memeriksa status identitas.
    if identity.status == "suspended" and identity.suspended_until and identity.suspended_until <= utcnow():  # Menangani suspend berakhir.
        return True  # Mengizinkan akses setelah waktu berakhir.
    return identity.status == "active"  # Menolak ban/suspend aktif.

def account_for(email, role):  # Mencari akun berdasarkan identitas dan role.
    return db.session.scalar(db.select(Account).join(Identity).where(Identity.email==email,Account.role==role))  # Query parameterized.

def key(path_env, default):  # Membaca file RSA.
    encoded = os.getenv(path_env.replace("_FILE", "_B64"))  # Base64 PEM dari environment.
    if encoded:  # Deployment tanpa file kunci.
        return base64.b64decode(encoded, validate=True)  # Decode PEM; base64 bukan enkripsi.
    return (ROOT / os.getenv(path_env,default)).read_bytes()  # Fallback development lokal.

def tokens(session):  # Membuat pasangan token.
    raw = secrets.token_urlsafe(48)  # Membuat refresh token acak.
    session.refresh_hash = digest(raw)  # Menyimpan hash saja.
    now = utcnow()  # Timestamp server.
    access = jwt.encode({"sub":session.account_id,"sid":session.id,"iat":now,"exp":now+timedelta(minutes=10),"iss":"berkongsi-auth","aud":"berkongsi-api","jti":secrets.token_hex(16)},key("JWT_PRIVATE_KEY_FILE","keys/private.pem"),algorithm="RS256")  # Menandatangani JWT.
    return {"access_token":access,"refresh_token":raw,"token_type":"Bearer","expires_in":600,"user":user_dict(session.account)}  # Mengembalikan pasangan.

def session_valid(session):  # Memeriksa sesi server.
    now = utcnow()  # Waktu sekarang.
    return session and not session.revoked and now < session.created_at+timedelta(hours=8) and now < session.last_seen+timedelta(minutes=30) and active(session.account.identity)  # Memeriksa expiry dan status.

def introspect(token):  # Memverifikasi access token.
    try:  # Membaca signature dan claims.
        claims = jwt.decode(token,key("JWT_PUBLIC_KEY_FILE","keys/public.pem"),algorithms=["RS256"],issuer="berkongsi-auth",audience="berkongsi-api",options={"require":["sub","sid","iat","exp","jti"]})  # Pin algoritma dan claims.
    except jwt.InvalidTokenError:  # Menangani token invalid.
        raise APIError("Invalid or expired token.",401) from None  # Menolak autentikasi.
    session = db.session.scalar(db.select(Session).where(Session.id==uid(claims["sid"])).with_for_update())  # Mengunci sesi.
    require(session_valid(session) and session.account_id==claims["sub"],"Session inactive.",401)  # Memeriksa revokasi.
    result = user_dict(session.account)  # Menyiapkan profil.
    session.last_seen = utcnow()  # Memperbarui aktivitas.
    db.session.commit()  # Menyimpan aktivitas.
    return result  # Mengembalikan profil terkini.

def revoke_identity(identity_id):  # Mencabut semua sesi identitas.
    account_ids = db.select(Account.id).where(Account.identity_id==identity_id)  # Subquery akun terkait.
    db.session.execute(db.update(Session).where(Session.account_id.in_(account_ids)).values(revoked=True))  # Revokasi atomik dalam transaksi.
