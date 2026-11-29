"""Factory Reputation Service."""
from common.core import make_app  # Factory.
from common import outbox  # Model outbox.
from reputation_service.routes import bp  # Blueprint.

def create_app(test_config=None):  # Membuat app.
    app=make_app("reputation",test_config)  # Konfigurasi.
    app.register_blueprint(bp)  # Daftarkan route.
    return app  # Aplikasi.
