"""Smoke test factory tiap service dalam proses terpisah. SQLite hanya untuk boot, bukan validasi PostgreSQL."""
import os  # Environment pengujian.
import subprocess  # Isolasi model tiap service.
import sys  # Python aktif.
from pathlib import Path  # Lokasi proyek.
import pytest  # Test runner.

ROOT=Path(__file__).resolve().parents[1]  # Root.
SERVICES={"auth_service":"auth","marketplace_service":"marketplace","reputation_service":"reputation","moderation_service":"moderation","notification_service":"notifications"}  # Mapping.

@pytest.mark.parametrize("module,service",SERVICES.items())  # Setiap service.
def test_boot_and_guard(module,service):  # Memastikan aplikasi dapat diimpor dan dijalankan.
    code=f"""
import os,json
os.environ['INTERNAL_API_KEY']='i'*48
from {module}.app import create_app
from common.core import db
app=create_app({{"TESTING":True,"SQLALCHEMY_DATABASE_URI":"sqlite://","GATEWAY_KEY":"g"*48,"RATELIMIT_ENABLED":False}})
with app.app_context():
    db.create_all()
client=app.test_client()
assert client.get('/health').json['service']=='{service}'
rules=json.load(open('api_gateway/routes.json'))
actual={{(r.rule,m) for r in app.url_map.iter_rules() if 'internal' not in r.rule.split('/') and r.rule!='/health' for m in r.methods if m not in ('HEAD','OPTIONS')}}
expected={{(r['rule'],m) for r in rules if r['service']=='{service}' for m in r['methods']}}
assert actual==expected,(actual-expected,expected-actual)
path=next(r['rule'] for r in rules if r['service']=='{service}' and '<' not in r['rule'] and 'GET' in r['methods'])
assert client.get(path).status_code==403
"""
    p=subprocess.run([sys.executable,"-c",code],cwd=ROOT,capture_output=True,text=True,timeout=30)  # Jalankan subprocess.
    assert p.returncode==0,p.stdout+p.stderr  # Memeriksa hasil.

def test_gateway_registry_and_cors(monkeypatch):  # Memeriksa gateway aktual.
    from common.core import PORTS  # Mapping service.
    from api_gateway.app import create_app  # Factory gateway.
    for service in PORTS:  # Key test berbeda.
        monkeypatch.setenv(f"{service.upper()}_GATEWAY_KEY",service+"x"*48)  # Secret test.
    monkeypatch.setenv("INTERNAL_API_KEY","i"*48)  # Internal key.
    app=create_app({"TESTING":True,"RATELIMIT_ENABLED":False})  # Factory.
    c=app.test_client()  # Test client.
    assert c.get("/health").status_code==200  # Liveness.
    assert c.get("/auth/internal/introspect").status_code==404  # Blok.
    assert c.get("/auth/unknown").status_code==404  # Unknown route.
    assert c.get("/auth/login").status_code==405  # Wrong method.
    assert c.get("/auth/universities",headers={"X-Gateway-Key":"fake"}).status_code==403  # Spoofed header.
    assert c.get("/auth/universities",headers={"Origin":"https://example.invalid"}).status_code==403  # CORS.
    assert c.options("/auth/login",headers={"Origin":"http://127.0.0.1:5173","Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"content-type"}).status_code==204  # Preflight.
