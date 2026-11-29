"""Menjalankan tick worker terhadap service Vercel untuk demo terawasi."""
import os  # Secret dan URL.
import time  # Jeda.
from concurrent.futures import ThreadPoolExecutor  # Tick tiap service paralel.
from urllib.parse import urlsplit  # Validasi URL.
import requests  # HTTP.
from dotenv import load_dotenv  # Memuat environment.
from pathlib import Path  # Root.

load_dotenv(Path(__file__).resolve().parents[1] / ".env.vercel.local", override=True)  # Konfigurasi lokal, jangan commit.
secret = os.environ["CRON_SECRET"]  # Secret yang sama pada server.
names = ["AUTH", "MARKETPLACE", "REPUTATION", "MODERATION", "NOTIFICATIONS"]  # Worker.
urls = {name: os.environ[f"{name}_SERVICE_URL"].rstrip("/") for name in names}  # URL deployment.
if len(secret) < 32 or any(urlsplit(url).scheme != "https" or not urlsplit(url).hostname or urlsplit(url).username or urlsplit(url).password or urlsplit(url).path or urlsplit(url).query or urlsplit(url).fragment for url in urls.values()):  # Validasi.
    raise SystemExit("Set HTTPS service URLs and a strong CRON_SECRET.")  # Fail closed.

def tick(item):  # HTTP tick satu service.
    name, base = item  # Target tepercaya.
    try:  # Menangani network.
        with requests.Session() as session:  # Session terpisah.
            session.trust_env = False  # Hindari proxy tidak sengaja.
            response = session.post(base + "/_maintenance", headers={"Authorization": "Bearer " + secret}, timeout=(5, 60), allow_redirects=False)  # Tick aman.
        print(name, response.status_code, flush=True)  # Status saja, tanpa secret.
    except requests.RequestException as error:  # Gangguan koneksi.
        print(name, type(error).__name__, flush=True)  # Diagnosis tanpa URL atau token.

try:  # Loop demo sampai Ctrl+C.
    with ThreadPoolExecutor(max_workers=5) as pool:  # Maksimal lima request paralel.
        while True:  # Worker runner lokal, API tetap di Vercel.
            list(pool.map(tick, urls.items()))  # Satu batch semua service.
            time.sleep(30)  # Jeda untuk demo; bukan untuk traffic produksi.
except KeyboardInterrupt:  # Penghentian.
    print("Maintenance stopped.")  # Status.
