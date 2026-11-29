"""Pengujian domain tanpa akses cloud; SQLite tidak menguji locking PostgreSQL."""
import subprocess  # Isolasi metadata model.
import sys  # Interpreter.
from pathlib import Path  # Lokasi.
import io  # Buffer gambar.
import pytest  # Test runner.
from PIL import Image  # Gambar.
from werkzeug.datastructures import FileStorage  # Upload.
from common import storage  # Validator.
from common.core import APIError  # Error bisnis.
ROOT=Path(__file__).resolve().parents[1]  # Root.

@pytest.mark.parametrize("name,mime,content",[("fake.png","image/png",b"not an image"),("malware.exe","application/octet-stream",b"x"),("fake.jpg","image/png",b"x"),("empty.png","image/png",b"")])  # File invalid.
def test_invalid_upload(name,mime,content):  # Memeriksa penolakan sebelum storage.
    with pytest.raises(APIError):  # Error validasi.
        storage.upload_image(FileStorage(stream=io.BytesIO(content),filename=name,content_type=mime),"test")  # Upload.

def test_normalize_valid_png(monkeypatch):  # Memastikan re-encode.
    class FakeS3:  # Storage test.
        def put_object(self,**kwargs):  # Menangkap payload.
            result.update(kwargs)  # Simpan byte.
    result={}  # Output.
    data=io.BytesIO()  # Buffer.
    Image.new("RGB",(20,20),"red").save(data,"PNG")  # Gambar valid.
    data.seek(0)  # Reset pointer.
    monkeypatch.setattr(storage,"client",lambda:FakeS3())  # Simulasi S3.
    monkeypatch.setenv("S3_BUCKET","test")  # Bucket test.
    key=storage.upload_image(FileStorage(stream=data,filename="test.png",content_type="image/png"),"evidence")  # Upload.
    assert key.startswith("evidence/") and key.endswith(".jpg")  # Nama aman.
    assert result["ContentType"]=="image/jpeg"  # MIME output.
    assert Image.open(io.BytesIO(result["Body"])).format=="JPEG"  # Decode output.

def test_stock_arithmetic_and_ownership():  # Domain stock, authorization dan constraints.
    code="""
import os
os.environ['INTERNAL_API_KEY']='i'*48
from marketplace_service.app import create_app
from marketplace_service.models import Product,Order,OrderItem,PaymentMethod
from marketplace_service.logic import reserve,release,allocate
from common.core import db,new_id,APIError
import common.core
app=create_app({'TESTING':True,'SQLALCHEMY_DATABASE_URI':'sqlite://','GATEWAY_KEY':'g'*48,'RATELIMIT_ENABLED':False})
buyer,merchant,other,bi,mi=[new_id() for _ in range(5)]
with app.app_context():
    db.create_all()
    p=Product(merchant_id=merchant,merchant_identity_id=mi,university='UGM',name='Calculator',description='Test',category='electronics',listing_type='secondhand',price=1000,available_stock=2,image_key='test.jpg')
    method=PaymentMethod(merchant_id=merchant,method_type='cod')
    db.session.add_all([p,method]);db.session.flush()
    o=Order(buyer_id=buyer,merchant_id=merchant,buyer_identity_id=bi,merchant_identity_id=mi,listing_type='secondhand',total_amount=1000,payment_method_id=method.id,payment_snapshot={'method_type':'cod'},idempotency_key=new_id(),request_hash='test')
    o.items.append(OrderItem(product_id=p.id,product_name=p.name,quantity=1,unit_price=1000));db.session.add(o);db.session.commit()
    reserve(o);assert (p.available_stock,p.reserved_stock)==(1,1)
    release(o);assert (p.available_stock,p.reserved_stock)==(2,0)
    release(o);assert (p.available_stock,p.reserved_stock)==(2,0)
    reserve(o);allocate(o);assert (p.available_stock,p.reserved_stock)==(1,0)
    db.session.commit();oid=o.id
    common.core.internal_call=lambda *a,**kw:{'user':{'id':other,'identity_id':new_id(),'role':'buyer','full_name':'Other'}}
    c=app.test_client()
    headers={'X-Gateway-Key':'g'*48,'Authorization':'Bearer fake'}
    assert c.get('/marketplace/orders/'+oid,headers=headers).status_code==404
    assert c.post('/marketplace/orders/'+oid+'/approve',headers=headers,json={}).status_code==403
    assert c.get('/marketplace/products?sort_by=invalid',headers=headers).status_code==400
"""
    result=subprocess.run([sys.executable,"-c",code],cwd=ROOT,capture_output=True,text=True,timeout=30)  # Tes terisolasi.
    assert result.returncode==0,result.stderr+result.stdout  # Hasil.
