"""Factory Auth Service."""
import os  # Memeriksa secret startup.
from common.core import make_app, require  # Membuat Flask app.
from common import outbox  # Mendaftarkan tabel outbox.
from auth_service.routes import bp  # Memuat route.

def create_app(test_config=None):  # Membuat aplikasi.
    app = make_app("auth",test_config)  # Menyiapkan konfigurasi.
    if not app.testing:  # Memeriksa konfigurasi OTP.
        require(len(os.getenv("OTP_SECRET",""))>=32,"Configure OTP_SECRET.",500)  # Secret HMAC wajib.
    app.register_blueprint(bp)  # Mendaftarkan endpoint.
    return app  # Mengembalikan app.
