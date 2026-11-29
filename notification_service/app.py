"""Factory Notification."""
from common.core import make_app  # Factory.
from common import outbox  # Model outbox.
from notification_service.routes import bp  # Blueprint.

def create_app(test_config=None):  # App factory.
    app=make_app("notifications",test_config)  # Konfigurasi.
    app.register_blueprint(bp)  # Route.
    return app  # Aplikasi.
