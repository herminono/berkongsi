"""Utilitas bersama; setiap proses memiliki database miliknya sendiri."""
import os  # Membaca konfigurasi runtime.
import hmac  # Membandingkan secret secara constant-time.
import re  # Memvalidasi format input.
from datetime import datetime, timezone  # Menyimpan waktu UTC.
from functools import wraps  # Mempertahankan nama decorator.
from pathlib import Path  # Menentukan lokasi konfigurasi.
from uuid import uuid4, UUID  # Menghasilkan dan memvalidasi identifier.
import requests  # Berkomunikasi melalui HTTP.
from dotenv import load_dotenv  # Memuat environment lokal.
from flask import Flask, jsonify, request, g, current_app, has_request_context  # Menyediakan konteks HTTP.
from flask_sqlalchemy import SQLAlchemy  # ORM database.
from flask_limiter import Limiter  # Membatasi request publik.
from sqlalchemy.exc import IntegrityError  # Menangani pelanggaran constraint.
from werkzeug.exceptions import HTTPException  # Menangani error HTTP.

ROOT = Path(__file__).resolve().parents[1]  # Root project.
load_dotenv(ROOT / ".env")  # Memuat konfigurasi pengguna.
db = SQLAlchemy()  # Membuat extension ORM.
PORTS = {"auth": 8001, "marketplace": 8002, "reputation": 8003, "moderation": 8004, "notifications": 8005}  # Peta layanan.

class APIError(Exception):  # Mendefinisikan error yang aman ditampilkan.
    def __init__(self, message, status=400):  # Menerima pesan dan status HTTP.
        super().__init__(message)  # Menyimpan pesan.
        self.status = status  # Menyimpan kode HTTP.

def require(condition, message, status=400):  # Memeriksa aturan bisnis.
    if not condition:  # Menangani aturan yang gagal.
        raise APIError(message, status)  # Mengembalikan error terkontrol.

def utcnow():  # Mendapatkan waktu server.
    return datetime.now(timezone.utc)  # Menghasilkan timestamp aware UTC.

def new_id():  # Menghasilkan primary key.
    return str(uuid4())  # Menggunakan UUID acak.

def uid(value):  # Memvalidasi ID resource.
    try:  # Mencoba parsing UUID.
        return str(UUID(str(value)))  # Mengembalikan bentuk standar.
    except (ValueError, TypeError, AttributeError):  # Menangani identifier salah.
        raise APIError("Invalid resource ID.") from None  # Menolak input.

def body():  # Membaca JSON.
    data = request.get_json(silent=True)  # Menghindari exception parse mentah.
    require(isinstance(data, dict), "JSON object required.", 400)  # Memerlukan objek.
    return data  # Mengembalikan payload.

def string(value, name, lo=1, hi=255):  # Memvalidasi teks pengguna.
    require(isinstance(value, str), f"{name} must be text.")  # Memeriksa tipe.
    value = value.strip()  # Menghapus spasi luar.
    require(lo <= len(value) <= hi and "\x00" not in value, f"Invalid {name}.")  # Membatasi panjang.
    return value  # Mengembalikan teks yang valid.

def integer(value, name, lo=0, hi=1000000000):  # Memvalidasi bilangan bulat.
    require(type(value) is int and lo <= value <= hi, f"Invalid {name}.")  # Menolak bool/float.
    return value  # Mengembalikan angka.

def enum(value, options, name):  # Menerapkan allowlist pilihan.
    require(isinstance(value, str) and value in options, f"Invalid {name}.")  # Memeriksa pilihan.
    return value  # Mengembalikan nilai.

def iso(value):  # Mengubah timestamp menjadi ISO 8601.
    return value.isoformat() if value else None  # Menangani nilai kosong.

def parse_date(value):  # Membaca waktu dari client.
    try:  # Memeriksa timestamp.
        result = datetime.fromisoformat(value.replace("Z", "+00:00"))  # Parsing ISO.
        require(result.tzinfo is not None, "Timezone required.")  # Mewajibkan timezone.
        return result.astimezone(timezone.utc)  # Menyamakan waktu ke UTC.
    except (AttributeError, ValueError):  # Menangani format salah.
        raise APIError("Invalid timestamp.") from None  # Menolak waktu invalid.

def secret_equal(a, b):  # Membandingkan key.
    return bool(a and b and hmac.compare_digest(a.encode(), b.encode()))  # Menghindari perbandingan biasa.

def internal_call(service, method, path, payload=None, token=None):  # Memanggil service terpercaya.
    headers = {"X-Internal-Key": os.environ["INTERNAL_API_KEY"]}  # Menambahkan key server-side.
    if token:  # Meneruskan identitas jika diperlukan.
        headers["Authorization"] = f"Bearer {token}"  # Menambahkan JWT.
    base = os.getenv(f"{service.upper()}_SERVICE_URL", f"http://127.0.0.1:{PORTS[service]}")  # Mengambil URL tetap.
    try:  # Menangani timeout dan kegagalan koneksi.
        with requests.Session() as session:  # Membatasi sesi HTTP.
            session.trust_env = False  # Menghindari proxy environment.
            r = session.request(method, base.rstrip("/") + path, json=payload, headers=headers, timeout=(3, 35 if service == "notifications" and path == "/notifications/internal/otp" else 12), allow_redirects=False)  # Mengirim HTTP.
        if r.status_code in (401,403,404,409,422):  # Mempertahankan error bisnis.
            raise APIError("Service rejected the request.", r.status_code)  # Menolak request.
        if not 200 <= r.status_code < 300:  # Kegagalan upstream.
            print(f"Dependency {service}: HTTP {r.status_code}", flush=True)  # Status saja, tanpa secret.
        require(200 <= r.status_code < 300, "Dependency unavailable.", 503)  # Fail closed.
        return r.json()  # Membaca JSON.
    except (requests.RequestException, ValueError) as error:  # Menangani kegagalan HTTP.
        print(f"Dependency {service}: {type(error).__name__}", flush=True)  # Diagnosis aman.
        raise APIError("Dependency unavailable.", 503) from None  # Tidak membocorkan detail.

def bearer():  # Mengambil access token.
    header = request.headers.get("Authorization", "")  # Membaca Authorization.
    require(header.startswith("Bearer ") and len(header) < 8192, "Authentication required.", 401)  # Memvalidasi format.
    return header[7:]  # Mengembalikan token.

def auth(*roles):  # Membuat decorator role authorization.
    def decorate(fn):  # Menerima route.
        @wraps(fn)  # Mempertahankan metadata fungsi.
        def wrapped(*args, **kwargs):  # Melakukan autentikasi setiap request.
            token = bearer()  # Mengambil JWT.
            if current_app.config["SERVICE"] == "auth":  # Menghindari HTTP ke diri sendiri.
                from auth_service.logic import introspect  # Mengimpor validator lokal.
                g.user = introspect(token)  # Memeriksa sesi dan akun.
            else:  # Memastikan service lain memakai Auth sebagai sumber kebenaran.
                g.user = internal_call("auth", "GET", "/auth/internal/introspect", token=token)["user"]  # Memvalidasi sesi.
            require(not roles or g.user["role"] in roles, "Forbidden.", 403)  # Memeriksa role.
            return fn(*args, **kwargs)  # Menjalankan route.
        return wrapped  # Mengembalikan fungsi wrapper.
    return decorate  # Mengembalikan decorator.

def get_or_404(model, id, lock=False):  # Mengambil satu resource.
    query = db.select(model).where(model.id == uid(id))  # Membuat query parameterized.
    if lock:  # Memerlukan lock transaksi.
        query = query.with_for_update()  # Mengunci baris.
    row = db.session.execute(query).scalar_one_or_none()  # Menjalankan query.
    require(row is not None, "Resource not found.", 404)  # Menolak ID tidak dikenal.
    return row  # Mengembalikan model.

def serialize(row, *fields):  # Membuat response dengan field eksplisit.
    return {name: iso(v) if isinstance(v, datetime) else v for name in fields if (v := getattr(row, name, None)) is not None}  # Mencegah kebocoran kolom.

def limit_page():  # Memvalidasi pagination.
    try:  # Membaca parameter angka.
        page = int(request.args.get("page", "1"))  # Mengambil halaman.
        size = int(request.args.get("limit", "50"))  # Mengambil page size.
    except ValueError:  # Menangani input tidak valid.
        raise APIError("Invalid pagination.") from None  # Menolak input.
    return integer(page, "page", 1, 10000), integer(size, "limit", 1, 100)  # Membatasi beban.

def rows(query):  # Mengambil halaman data.
    page, size = limit_page()  # Membaca pagination.
    return db.session.scalars(query.offset((page-1)*size).limit(size)).all()  # Menjalankan query terikat.

def client_ip():  # Mengambil alamat yang dipercaya.
    key = request.headers.get("X-Gateway-Key")  # Membaca key.
    expected = current_app.config["GATEWAY_KEY"]  # Mengambil key service.
    return request.headers.get("X-Gateway-Client-IP", request.remote_addr) if secret_equal(key, expected) else request.remote_addr  # Menghindari spoofing.

limiter = Limiter(key_func=client_ip, default_limits=["240 per minute"])  # Membuat rate limiter.

def make_app(service, test_config=None):  # Membuat aplikasi microservice.
    app = Flask(service, static_folder=None)  # Tidak membuka static route.
    prefix = service.upper()  # Menyiapkan prefix env.
    app.config.update(SERVICE=service, SQLALCHEMY_DATABASE_URI=os.getenv(f"{prefix}_DATABASE_URL"), SQLALCHEMY_TRACK_MODIFICATIONS=False, MAX_CONTENT_LENGTH=6*1024*1024, GATEWAY_KEY=os.getenv(f"{prefix}_GATEWAY_KEY"), RATELIMIT_STORAGE_URI=os.getenv("RATELIMIT_STORAGE_URI","memory://"), DEBUG=False)  # Memuat konfigurasi.
    if test_config:  # Mengizinkan database test eksplisit.
        app.config.update(test_config)  # Menggunakan konfigurasi test.
    if not app.testing:  # Memastikan konfigurasi production/local valid.
        require(bool(app.config["SQLALCHEMY_DATABASE_URI"]), f"Missing {prefix}_DATABASE_URL", 500)  # Mewajibkan database.
        require(str(app.config["SQLALCHEMY_DATABASE_URI"]).startswith("postgresql"), "PostgreSQL required.", 500)  # Mewajibkan PostgreSQL.
        require(len(app.config["GATEWAY_KEY"] or "") >= 32 and len(os.getenv("INTERNAL_API_KEY","")) >= 32 and app.config["GATEWAY_KEY"] != os.getenv("INTERNAL_API_KEY"), "Configure distinct service keys.", 500)  # Memastikan key kuat.
    db.init_app(app)  # Menghubungkan ORM.
    @app.before_request  # Memeriksa sumber komunikasi.
    def guard():  # Mengamankan endpoint langsung.
        if request.path == "/_maintenance" and app.config.get("SERVERLESS_MAINTENANCE"):  # Route khusus dengan autentikasi cron sendiri.
            return None  # Handler mewajibkan CRON_SECRET.
        if request.path == "/health":  # Mengizinkan liveness lokal.
            return None  # Melanjutkan health check.
        internal = "internal" in (request.url_rule.rule if request.url_rule else request.path).lower().split("/")  # Mengenali route internal.
        expected = os.getenv("INTERNAL_API_KEY") if internal else app.config["GATEWAY_KEY"]  # Menentukan key.
        header = "X-Internal-Key" if internal else "X-Gateway-Key"  # Menentukan header.
        require(secret_equal(request.headers.get(header), expected), "Forbidden.", 403)  # Menolak bypass.
    limiter.init_app(app)  # Mengaktifkan rate limit.
    @app.get("/health")  # Endpoint health service.
    def health():  # Menampilkan liveness.
        return jsonify(service=service, status="ok")  # Mengembalikan JSON.
    @app.errorhandler(APIError)  # Menangani error domain.
    def handle(error):  # Menghindari bocoran detail.
        db.session.rollback()  # Membatalkan transaksi.
        return jsonify(message=str(error)), error.status  # Mengirim pesan.
    @app.errorhandler(IntegrityError)  # Menangani konflik database.
    def conflict(error):  # Menghindari detail SQL.
        db.session.rollback()  # Membatalkan transaksi.
        return jsonify(message="Conflicting record."), 409  # Mengembalikan konflik.
    @app.errorhandler(HTTPException)  # Menangani HTTP bawaan.
    def http_error(error):  # Menstandardisasi response.
        response = error.get_response()  # Mempertahankan header HTTP.
        response.set_data(app.json.dumps({"message":error.name}))  # Mengirim JSON.
        response.content_type = "application/json"  # Menentukan content type.
        return response  # Mengembalikan error.
    @app.errorhandler(Exception)  # Menangani kegagalan lain.
    def unexpected(error):  # Menyimpan error secara lokal.
        db.session.rollback()  # Membatalkan transaksi.
        app.logger.error("Unhandled service error: %s", type(error).__name__)  # Tidak mencatat secret atau query.
        return jsonify(message="Internal server error."), 500  # Menyembunyikan detail.
    return app  # Mengembalikan aplikasi.

def emit(action, resource_id, recipients=(), message=None):  # Mengantrekan event setelah perubahan bisnis.
    from common.outbox import Outbox  # Memuat model event.
    actor = getattr(g, "user", {}) if has_request_context() else {}  # Mengambil identitas request.
    db.session.add(Outbox(id=new_id(), kind="audit", payload={"actor_id":actor.get("id"),"actor_name":actor.get("full_name","System"),"actor_role":actor.get("role","system"),"action":action,"resource_id":resource_id}))  # Menyimpan audit dalam transaksi.
    for account_id in recipients:  # Menambahkan notifikasi bagi setiap penerima.
        db.session.add(Outbox(id=new_id(), kind="notification", payload={"account_id":account_id,"title":action.replace("_"," ").title(),"message":message or action.replace("_"," "),"resource_id":resource_id}))  # Menyimpan event notifikasi.
