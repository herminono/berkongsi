"""Maintenance bounded untuk Flask di Vercel; tanpa thread setelah respons."""
import os  # Secret environment.
import time  # Membatasi durasi pemrosesan.
from flask import jsonify, request  # HTTP.
from common.core import db, require, secret_equal  # Database dan autentikasi.

def configure_serverless(app, service):  # Memasang route hanya pada entrypoint deployment.
    app.config["SERVERLESS_MAINTENANCE"] = True  # Mengizinkan handler autentikasi cron.
    if service == "marketplace":  # Pemilik stok dan order.
        @app.before_request  # Sesudah guard service asli.
        def expire_on_access():  # Melepas stok ketika katalog atau pesanan diakses.
            path = request.path  # Path request.
            if path.startswith(("/marketplace/products", "/marketplace/orders", "/marketplace/cart", "/marketplace/wishlist")) and request.method != "OPTIONS" and "internal" not in path.split("/"):  # Route publik melalui gateway saja.
                from marketplace_service.logic import expire_orders  # Logika expiry asal.
                expire_orders()  # Batch hingga 50; payment deadline tetap diperiksa per order.

    @app.route("/_maintenance", methods=["GET", "POST"])  # Cron Vercel atau scheduler tepercaya.
    def maintenance():  # Melakukan batch terbatas, tidak pernah loop tanpa akhir.
        secret = os.getenv("CRON_SECRET", "")  # Secret server.
        require(len(secret) >= 32 and secret_equal(request.headers.get("Authorization"), "Bearer " + secret), "Forbidden.", 403)  # Autentikasi constant-time.
        if service == "gateway":  # Gateway tidak punya DB.
            return jsonify(status="ok", service=service, processed=0)  # No-op cron.
        from common.outbox import deliver_one  # Pengiriman audit dan event.
        start = time.monotonic()  # Deadline lunak batch.
        expired, processed, emails = 0, 0, 0  # Counter.
        if service == "marketplace":  # Expiration background.
            from marketplace_service.logic import expire_orders  # State machine.
            expired = expire_orders()  # Release stok.
        for _ in range(5):  # Batas jumlah event.
            if time.monotonic() - start >= 15:  # Jangan mulai pekerjaan baru terlalu lama.
                break  # Lanjut pada tick berikut.
            if not deliver_one():  # Outbox kosong.
                break  # Selesai.
            processed += 1  # Event dicoba; retry tetap tersimpan.
        if service == "notifications":  # Email tertunda.
            from notification_service.logic import delivery_one  # SMTP worker.
            for _ in range(3):  # Batch kecil.
                if time.monotonic() - start >= 15 or not delivery_one():  # Deadline lunak atau kosong.
                    break  # Selesai.
                emails += 1  # Jumlah percobaan email.
        return jsonify(status="ok", service=service, processed=processed, expired=expired, email_attempts=emails)  # Counter bukan klaim sukses delivery.
