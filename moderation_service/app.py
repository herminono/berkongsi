"""Factory Moderation."""
from common.core import make_app  # Factory.
from common import outbox  # Outbox.
from moderation_service.routes import bp  # Blueprint.

def create_app(test_config=None):  # Factory.
    app=make_app("moderation",test_config)  # Konfigurasi.
    app.register_blueprint(bp)  # Route.
    return app  # Aplikasi.
