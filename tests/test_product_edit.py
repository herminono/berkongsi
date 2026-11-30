"""Uji edit listing dengan Flask, SQLite sementara, dan storage gambar lokal."""
import io  # Buffer gambar test.
from urllib.parse import urlsplit  # Membaca object key dari URL.
import pytest  # Test runner.
from PIL import Image  # Membuat gambar PNG/JPEG asli.
from werkzeug.datastructures import MultiDict  # Membuat field multipart duplikat.
from common import core  # Mock komunikasi Auth saja.
from common.core import db, new_id, APIError  # ORM dan validasi.
from common.outbox import Outbox  # Memeriksa audit.
from marketplace_service.app import create_app  # Factory Marketplace.
from marketplace_service.models import Product  # Model produk.


@pytest.fixture
def shop(monkeypatch, tmp_path):  # Siapkan katalog tanpa menyentuh database produksi.
    owner, stranger, buyer = new_id(), new_id(), new_id()  # Akun uji.
    users = {"owner": {"id":owner,"role":"merchant"},  # Pemilik.
             "stranger": {"id":stranger,"role":"merchant"},  # Merchant lain.
             "buyer": {"id":buyer,"role":"buyer"}}  # Buyer.
    def introspection(service, method, path, payload=None, token=None):  # Simulasi Auth.
        assert (service,method,path)==("auth","GET","/auth/internal/introspect")  # Verifikasi prosedur.
        if token not in users:  # Token palsu.
            raise APIError("Invalid token.",401)  # Tolak.
        return {"user":{**users[token],"full_name":"Test User"}}  # Identitas uji.
    monkeypatch.setattr(core,"internal_call",introspection)  # Hanya jaringan Auth dimock.
    monkeypatch.setenv("INTERNAL_API_KEY","i"*48)  # Secret palsu.
    monkeypatch.setenv("STORAGE_MODE","local")  # Tidak menghubungi S3 atau Neon.
    monkeypatch.setenv("LOCAL_MEDIA_DIR",str(tmp_path))  # Folder test terisolasi.
    monkeypatch.setenv("LOCAL_MEDIA_SECRET","s"*48)  # Secret palsu.
    monkeypatch.setenv("LOCAL_MEDIA_BASE_URL","http://127.0.0.1:8000")  # URL test.
    app = create_app({"TESTING":True,"SQLALCHEMY_DATABASE_URI":"sqlite://","GATEWAY_KEY":"g"*48,"RATELIMIT_ENABLED":False})  # DB sementara.
    old_key = f"products/{new_id()}.jpg"  # Foto lama.
    (tmp_path/"products").mkdir()  # Folder media test.
    Image.new("RGB",(32,32),"blue").save(tmp_path/old_key,"JPEG")  # Foto awal.
    with app.app_context():  # Menyiapkan DB.
        db.create_all()  # Schema test.
        p = Product(merchant_id=owner,merchant_identity_id=new_id(),university="UGM",name="Old name",description="Old description",category="books",listing_type="rental",price=20000,available_stock=5,reserved_stock=2,image_key=old_key)  # Listing dengan stok reserved.
        db.session.add(p)  # Insert listing.
        db.session.commit()  # Simpan.
        product_id = p.id  # ID fixture.
    yield app, app.test_client(), product_id, old_key, tmp_path  # Lingkungan test.
    with app.app_context():  # Bersihkan sesudah test.
        db.session.remove()  # Tutup session.
        db.drop_all()  # Hapus hanya SQLite test.


def headers(token="owner"):  # Header simulasi Gateway.
    return {"X-Gateway-Key":"g"*48,"Authorization":"Bearer "+token}  # Tidak memakai secret asli.


def photo(fmt="PNG", name="new.png"):  # File gambar baru.
    buf = io.BytesIO()  # Buffer.
    Image.new("RGB",(32,32),"green").save(buf,fmt)  # Gambar asli.
    buf.seek(0)  # Kembali ke awal.
    return buf,name,("image/png" if fmt=="PNG" else "image/jpeg")  # Tuple multipart.


def path(shop):  # URL listing.
    return f"/marketplace/products/{shop[2]}"  # Endpoint PATCH terdaftar.


def persisted(shop):  # Baca hasil commit dari session baru.
    app,_,product_id,_,_ = shop  # Fixture.
    with app.app_context():  # Konteks database.
        p = db.session.get(Product,product_id)  # Ambil listing.
        return {k:getattr(p,k) for k in ("image_key","name","description","category","price","available_stock","reserved_stock","listing_type","active")}  # Data penting.


def test_json_edit_keeps_photo(shop):  # Kompatibilitas client lama.
    client = shop[1]  # Client.
    result = client.patch(path(shop),headers=headers(),json={"name":"New name","description":"New description","category":"hobby","price":30000,"stock":4})  # Update tanpa foto.
    assert result.status_code==200  # Berhasil.
    assert persisted(shop)=={"image_key":shop[3],"name":"New name","description":"New description","category":"hobby","price":30000,"available_stock":4,"reserved_stock":2,"listing_type":"rental","active":True}  # Semua invariant.
    assert len(list(shop[4].rglob("*.jpg")))==1  # Tidak membuat foto baru.


@pytest.mark.parametrize("fmt,name",[("PNG","new.png"),("JPEG","new.jpg"),("JPEG","new.jpeg")])  # Format resmi.
def test_replace_photo(shop,fmt,name):  # Upload foto dan perubahan teks dalam satu request.
    app,client,_,old_key,root = shop  # Fixture.
    response = client.patch(path(shop),headers=headers(),data={"file":photo(fmt,name),"name":"Updated item"},content_type="multipart/form-data")  # Request multipart.
    assert response.status_code==200,response.json  # Berhasil.
    row = persisted(shop)  # Baca data.
    assert row["image_key"]!=old_key and row["name"]=="Updated item"  # Key baru.
    assert row["available_stock"]==5 and row["reserved_stock"]==2  # Stok tetap.
    assert urlsplit(response.json["product"]["image_url"]).path.endswith(row["image_key"])  # URL foto baru.
    assert Image.open(root/row["image_key"]).format=="JPEG"  # Normalisasi.
    assert (root/old_key).is_file()  # Foto lama tidak dihapus otomatis.
    with app.app_context():  # Periksa audit.
        event=db.session.scalar(db.select(Outbox).where(Outbox.kind=="audit"))  # Ambil event.
        assert event.payload["action"]=="PRODUCT_UPDATED" and event.payload["resource_id"]==shop[2]  # Audit tepat.


def test_multipart_price_and_stock(shop):  # Field multipart dikonversi dengan benar.
    result=shop[1].patch(path(shop),headers=headers(),data={"stock":"7","price":"31500","category":"electronics","file":photo()},content_type="multipart/form-data")  # Angka berupa string.
    assert result.status_code==200  # Berhasil.
    p=persisted(shop)  # DB.
    assert (p["available_stock"],p["reserved_stock"],p["price"],p["category"])==(7,2,31500,"electronics")  # Invariant.


@pytest.mark.parametrize("token,expected",[("stranger",404),("buyer",403),("invalid",401)])  # Role dan ownership.
def test_unauthorized_photo(shop,token,expected):  # Tidak boleh edit produk pihak lain.
    before=persisted(shop)  # Snapshot.
    response=shop[1].patch(path(shop),headers=headers(token),data={"file":photo()},content_type="multipart/form-data")  # Percobaan edit.
    assert response.status_code==expected  # Akses ditolak.
    assert persisted(shop)==before  # Tidak mengubah DB.
    assert len(list(shop[4].rglob("*.jpg")))==1  # Tidak menyimpan foto.


@pytest.mark.parametrize("data,status",[
    ({"stock":"-1"},400),  # Stok negatif.
    ({"stock":"1.5"},400),  # Stok pecahan.
    ({"price":"0"},400),  # Harga nol.
    ({"category":"invalid"},400),  # Kategori di luar allowlist.
    ({"merchant_id":"new-owner"},400),  # Mass assignment.
])  # Semua field invalid.
def test_invalid_form_no_upload(shop,data,status):  # Validasi sebelum upload.
    before=persisted(shop)  # Snapshot.
    result=shop[1].patch(path(shop),headers=headers(),data={**data,"file":photo()},content_type="multipart/form-data")  # Foto valid dengan field invalid.
    assert result.status_code==status  # Ditolak.
    assert persisted(shop)==before  # DB lama.
    assert len(list(shop[4].rglob("*.jpg")))==1  # Foto tidak tersimpan.


@pytest.mark.parametrize("kind,status",[("fake",415),("wrong-extension",415),("oversize",413)])  # Validasi media.
def test_invalid_photo_keeps_product(shop,kind,status):  # Perubahan lain tidak di-commit.
    before=persisted(shop)  # Snapshot.
    if kind=="fake":  # Isi bukan gambar.
        file=(io.BytesIO(b"not an image"),"fake.png","image/png")  # MIME palsu.
    elif kind=="wrong-extension":  # Ekstensi tidak diizinkan.
        file=photo("PNG","photo.gif")  # Isi PNG tetapi ekstensi GIF.
    else:  # Lebihi batas backend local 5 MiB.
        file=(io.BytesIO(b"x"*(5*1024*1024+1)),"large.png","image/png")  # File terlalu besar.
    result=shop[1].patch(path(shop),headers=headers(),data={"name":"Should not change","file":file},content_type="multipart/form-data")  # Request invalid.
    assert result.status_code==status  # Ditolak.
    assert persisted(shop)==before  # Foto dan nama tetap.
    assert len(list(shop[4].rglob("*.jpg")))==1  # Tidak ada file baru.


def test_duplicate_file_and_field(shop):  # Tolak input duplikat.
    client=shop[1]  # Client.
    for fields in [MultiDict([("stock","2"),("stock","5"),("file",photo())]),MultiDict([("file",photo()),("file",photo())])]:  # Request ambigu.
        result=client.patch(path(shop),headers=headers(),data=fields,content_type="multipart/form-data")  # Multipart.
        assert result.status_code==400  # Ditolak.
    assert persisted(shop)["image_key"]==shop[3]  # Foto lama.


def test_reactivate_and_forbid_image_key(shop):  # Aktivasi lama dan anti manipulasi key.
    client=shop[1]  # Client.
    assert client.delete(path(shop),headers=headers()).status_code==200  # Hide.
    assert client.patch(path(shop),headers=headers(),json={"active":True}).status_code==200  # Reactivate.
    assert client.patch(path(shop),headers=headers(),json={"image_key":"other/image.jpg"}).status_code==400  # Tolak key buatan pengguna.
    assert persisted(shop)["active"] is True and persisted(shop)["image_key"]==shop[3]  # Invariant.
