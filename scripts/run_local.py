"""Menjalankan lima service, gateway, dan worker tanpa Docker."""
import subprocess  # Menjalankan proses.
import sys  # Python aktif.
import time  # Menunggu proses.
from pathlib import Path  # Root.

root=Path(__file__).resolve().parents[1]  # Root.
services=["auth","marketplace","reputation","moderation","notifications"]  # Service.
children=[]  # Daftar proses.
try:  # Menjaga lifecycle proses.
    for name in services+["gateway"]:  # Server HTTP.
        children.append(subprocess.Popen([sys.executable,"manage.py","serve",name],cwd=root))  # Mulai server.
    for name in services:  # Worker database.
        children.append(subprocess.Popen([sys.executable,"manage.py","worker",name],cwd=root))  # Mulai worker.
    print("Gateway: http://127.0.0.1:8000 — press Ctrl+C to stop.")  # Informasi.
    while all(p.poll() is None for p in children):  # Menunggu semua proses.
        time.sleep(1)  # Jeda.
    print("A service stopped. Shutting down local stack.")  # Gagal start.
except KeyboardInterrupt:  # Penghentian manual.
    pass  # Lanjut cleanup.
finally:  # Menghentikan child processes.
    for p in children:  # Semua proses.
        if p.poll() is None:  # Masih berjalan.
            p.terminate()  # Hentikan.
    for p in children:  # Tunggu.
        try:  # Graceful.
            p.wait(timeout=5)  # Batas waktu.
        except subprocess.TimeoutExpired:  # Process macet.
            p.kill()  # Hentikan paksa.
