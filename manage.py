"""CLI lokal untuk menjalankan service, inisialisasi database, dan worker."""
import argparse  # CLI args.
import importlib  # Import satu service agar metadata DB terisolasi.
import time  # Worker.
from getpass import getpass  # Password interaktif.
from common.core import PORTS,db  # Config.

MODULES={**{name:name+"_service" for name in PORTS if name!="notifications"},"notifications":"notification_service","gateway":"api_gateway"}  # Modul.
parser=argparse.ArgumentParser(description="Berkongsi CLI")  # Parser.
parser.add_argument("command",choices=["serve","init-db","worker","create-moderator"])  # Commands.
parser.add_argument("service",choices=MODULES)  # Service.
args=parser.parse_args()  # Parsing.
app=importlib.import_module(MODULES[args.service]+".app").create_app()  # Membuat app.
if args.command=="serve":  # Menjalankan HTTP.
    from waitress import serve  # WSGI server lokal.
    serve(app,host="127.0.0.1",port=PORTS.get(args.service,8000),threads=8)  # Bind loopback.
elif args.service=="gateway":  # Gateway tidak memiliki DB.
    parser.error("Gateway only supports serve.")  # Menolak command lain.
else:  # Command database.
    with app.app_context():  # Konteks Flask.
        if args.command=="init-db":  # Membuat schema awal.
            db.create_all()  # Tidak menghapus tabel.
            print("Schema initialized.")  # Informasi.
        elif args.command=="create-moderator":  # Akun moderator premade.
            if args.service!="auth":  # Hanya Auth.
                parser.error("Use auth service.")  # Menolak.
            from auth_service.models import Identity,Account  # Model auth.
            from auth_service.logic import email_value,password_value  # Validasi.
            from werkzeug.security import generate_password_hash  # Hash.
            if db.session.scalar(db.select(Account).where(Account.role=="moderator")):  # Satu moderator.
                raise RuntimeError("Moderator already exists.")  # Menolak duplikasi.
            email=email_value(input("Moderator personal email: "))  # Email moderator.
            password=password_value(getpass("Moderator password (min. 10 characters): "))  # Input tersembunyi.
            if password!=getpass("Confirm password: "):  # Konfirmasi.
                raise RuntimeError("Passwords do not match.")  # Menolak.
            identity=Identity(email=email,full_name="Moderator")  # Identitas admin.
            db.session.add(identity)  # Simpan.
            db.session.flush()  # ID.
            db.session.add(Account(identity_id=identity.id,role="moderator",password_hash=generate_password_hash(password)))  # Akun.
            db.session.commit()  # Commit.
            print("Moderator created.")  # Status.
        else:  # Worker berkala.
            from common.outbox import deliver_one  # Delivery outbox.
            print(f"Worker: {args.service}")  # Status.
            while True:  # Loop.
                try:  # Fail/retry.
                    if args.service=="marketplace":  # Expiry order.
                        from marketplace_service.logic import expire_orders  # Scheduler.
                        expire_orders()  # Melepas stok.
                    if args.service=="notifications":  # SMTP.
                        from notification_service.logic import delivery_one  # Delivery.
                        for _ in range(10):  # Batch.
                            if not delivery_one():  # Antrean habis.
                                break  # Berhenti.
                    for _ in range(20):  # Batch outbox.
                        if not deliver_one():  # Antrean habis.
                            break  # Berhenti.
                except Exception as e:  # Menangani gangguan.
                    db.session.rollback()  # Rollback.
                    print("Worker error:",type(e).__name__)  # Log aman.
                finally:  # Melepaskan koneksi setelah batch.
                    db.session.remove()  # Reset session.
                time.sleep(3)  # Jeda.
