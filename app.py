"""Entrypoint Flask Vercel: satu deployment untuk satu service."""
import importlib  # Import hanya service yang dipilih.
import os  # Environment aplikasi.
from common.core import require  # Error aman.
from common.serverless import configure_serverless  # Maintenance dan expiry.

MODULES = {"gateway": "api_gateway", "auth": "auth_service", "marketplace": "marketplace_service", "reputation": "reputation_service", "moderation": "moderation_service", "notifications": "notification_service"}  # Peta tetap.
service = os.environ.get("BERKONGSI_SERVICE", "gateway")  # Pilih project.
require(service in MODULES, "Invalid BERKONGSI_SERVICE.", 500)  # Validasi.
app = importlib.import_module(MODULES[service] + ".app").create_app()  # Instance WSGI.
configure_serverless(app, service)  # Menambahkan maintenance terproteksi.
