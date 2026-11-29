"""Smoke/security test lokal; jalankan hanya saat stack test telah tersedia."""
import os  # Env.
import pytest  # Test runner.
import requests  # HTTP.
BASE=os.getenv("BERKONGSI_TEST_GATEWAY","http://127.0.0.1:8000")  # Gateway test.
pytestmark=pytest.mark.skipif(os.getenv("BERKONGSI_RUN_LIVE")!="1",reason="Enable live tests explicitly")  # Opt-in.

def call(method,path,**kwargs):  # Request ke gateway.
    return requests.request(method,BASE+path,timeout=15,**kwargs)  # HTTP.

def test_health():  # Health.
    assert call("GET","/health").status_code==200  # Gateway hidup.

@pytest.mark.parametrize("path",["/auth/internal/introspect","/marketplace/orders/internal/00000000-0000-0000-0000-000000000000","/moderation/internal/audit-events","/notifications/internal/otp"])  # Endpoint internal.
def test_internal(path):  # Tidak dapat diproksi.
    assert call("GET",path).status_code==404  # Blok.

@pytest.mark.parametrize("path",["/auth/me","/marketplace/orders","/moderation/moderator/accounts","/notifications","/reputation/me/summary"])  # Protected routes.
def test_auth_required(path):  # Tanpa JWT.
    assert call("GET",path).status_code==401  # Ditolak.

def test_spoofed_key():  # Header spoof.
    assert call("GET","/auth/universities",headers={"X-Gateway-Key":"fake"}).status_code==403  # Ditolak.

def test_invalid_origin():  # CORS.
    assert call("GET","/auth/universities",headers={"Origin":"https://example.invalid"}).status_code==403  # Ditolak.

def test_preflight():  # CORS.
    r=call("OPTIONS","/auth/login",headers={"Origin":"http://127.0.0.1:5173","Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"content-type"})  # Preflight.
    assert r.status_code==204  # Diterima.

def test_direct_service_guard():  # Bypass gateway.
    assert requests.get("http://127.0.0.1:8001/auth/universities",timeout=5).status_code==403  # Ditolak.

def test_sort_allowlist():  # Input SQL tidak dijadikan ekspresi ORDER BY.
    assert call("GET","/marketplace/products",params={"sort_by":"price; SELECT 1"}).status_code==400  # Ditolak.
