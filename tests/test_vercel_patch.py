"""Test serverless tanpa menghubungi Vercel atau Neon."""
import io  # File gambar.
import os  # Environment subprocess.
import subprocess  # Isolasi factory.
import sys  # Interpreter.
from urllib.parse import urlsplit  # Tautan media.
import pytest  # Runner.
from PIL import Image  # Gambar uji.
from werkzeug.datastructures import FileStorage  # Upload.
from common import storage, media_db  # Backend media.
from common.core import PORTS  # Peta.
from api_gateway.app import create_app  # Gateway.
from common.serverless import configure_serverless  # Maintenance.

@pytest.fixture
def gateway(monkeypatch):  # Konfigurasi test.
    monkeypatch.setenv("STORAGE_MODE", "postgres")  # Storage database.
    monkeypatch.setenv("LOCAL_MEDIA_BASE_URL", "https://gateway.example")  # HTTPS.
    monkeypatch.setenv("LOCAL_MEDIA_SECRET", "m"*48)  # Secret fake.
    monkeypatch.setenv("CRON_SECRET", "c"*48)  # Secret fake.
    monkeypatch.setenv("INTERNAL_API_KEY", "i"*48)  # Secret fake.
    for service in PORTS:  # Kunci gateway.
        monkeypatch.setenv(service.upper()+"_GATEWAY_KEY", service+"g"*48)  # Secret unik.
    app = create_app({"TESTING":True,"RATELIMIT_ENABLED":False})  # Factory.
    configure_serverless(app, "gateway")  # Tambah endpoint maintenance.
    return app.test_client()  # Test client.

def test_postgres_media(gateway, monkeypatch):  # Uji storage dan URL, koneksi DB dimock.
    stored = {}  # Simulasi database binary.
    monkeypatch.setattr(media_db,"store",lambda key, content: stored.update({key:content}))  # Mock write.
    monkeypatch.setattr(media_db,"load",lambda key: stored[key])  # Mock read.
    data=io.BytesIO()  # Buffer.
    Image.new("RGB",(32,32),"green").save(data,"PNG")  # PNG asli.
    data.seek(0)  # Reset.
    key=storage.upload_image(FileStorage(stream=data,filename="photo.png",content_type="image/png"),"evidence")  # Upload.
    assert Image.open(io.BytesIO(stored[key])).format=="JPEG"  # Normalisasi.
    u=urlsplit(storage.signed_url(key))  # Signed link.
    assert gateway.get(u.path).status_code==403  # Tanpa signature.
    assert gateway.get(u.path+"?"+u.query).data==stored[key]  # Bisa dibaca.
    assert gateway.get(u.path+"?"+u.query+"&expires=123").status_code==403  # Query ganda.
    assert gateway.get(u.path+"?"+u.query).headers["Cache-Control"]=="no-store"  # Cache privat.
    old=storage.time.time  # Jam asli.
    now=old()  # Waktu awal.
    monkeypatch.setattr(storage.time,"time",lambda:now+301)  # Lewat expiry.
    assert gateway.get(u.path+"?"+u.query).status_code==403  # Tautan kedaluwarsa.

def test_cron_guard(gateway):  # Cron harus autentik.
    assert gateway.get("/_maintenance").status_code==403  # Tanpa secret.
    assert gateway.post("/_maintenance",headers={"Authorization":"Bearer invalid"}).status_code==403  # Secret salah.
    assert gateway.post("/_maintenance",headers={"Authorization":"Bearer "+"c"*48}).status_code==200  # Secret valid.

@pytest.mark.parametrize("service", ["gateway",*PORTS])  # Entrypoint tiap deployment.
def test_entrypoint(service):  # Import app tanpa CLI dan DB aktif.
    env = dict(os.environ,BERKONGSI_SERVICE=service,INTERNAL_API_KEY="i"*48,CRON_SECRET="c"*48,OTP_SECRET="o"*48)  # Secret uji.
    for name in PORTS:  # Semua konfigurasi.
        env[name.upper()+"_GATEWAY_KEY"]=name+"g"*48  # Key.
        env[name.upper()+"_DATABASE_URL"]="postgresql+psycopg://test:test@localhost/test"  # Lazy DB.
    code="from app import app; c=app.test_client(); assert c.get('/health').status_code==200; assert c.get('/_maintenance').status_code==403"  # Uji WSGI.
    result=subprocess.run([sys.executable,"-c",code],env=env,capture_output=True,text=True,timeout=30)  # Proses sendiri.
    assert result.returncode==0,result.stderr  # Boot dan guard.
