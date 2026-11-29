"""Factory Marketplace."""
from common.core import make_app  # Factory bersama.
from common import outbox  # Model outbox.
from marketplace_service.catalogue import bp as catalogue  # Blueprint katalog.
from marketplace_service.orders import bp as orders  # Blueprint order.

def create_app(test_config=None):  # Membuat app.
    app=make_app("marketplace",test_config)  # Konfigurasi.
    app.register_blueprint(catalogue)  # Katalog.
    app.register_blueprint(orders)  # Order.
    return app  # Aplikasi.
