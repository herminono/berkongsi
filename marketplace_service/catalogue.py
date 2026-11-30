"""Endpoint katalog, keranjang, wishlist, dan metode pembayaran."""
from flask import Blueprint, jsonify, request, g  # Flask API.
from common.core import db, body, auth, string, integer, enum, require, uid, get_or_404, rows, emit, internal_call  # Validasi.
from sqlalchemy.dialects.postgresql import insert  # Upsert atomik.
from common.storage import upload_image, signed_url  # Gambar object storage.
from marketplace_service.models import Product, MerchantRating, CartItem, Wishlist, PaymentMethod  # Model katalog.
from marketplace_service.logic import product_data, payment_data, assert_other, assert_active_merchant  # Logika.

bp = Blueprint("catalogue",__name__)  # Blueprint katalog.
CATEGORIES = {  # Delapan kategori yang dapat dipilih untuk listing baru.
    "books", "lab_equipment", "stationery", "apps_software",  # Kebutuhan belajar.
    "electronics", "sports", "dorm_needs", "hobby",  # Kebutuhan lain dan hobi.
}  # Allowlist kategori sesuai desain frontend.

@bp.get("/marketplace/categories")  # Daftar kategori.
def categories():  # Mengembalikan kategori yang didukung.
    return jsonify(categories=sorted(CATEGORIES))  # Response kategori.

@bp.get("/marketplace/products")  # Daftar produk.
def products():  # Memfilter dan mengurutkan katalog.
    q = db.select(Product).where(Product.active.is_(True))  # Produk aktif.
    args = request.args  # Parameter URL.
    for name,column in (("university_id",Product.university),("category",Product.category),("listing_type",Product.listing_type),("merchant_id",Product.merchant_id)):  # Allowlist filter.
        if args.get(name):  # Filter opsional.
            q = q.where(column==string(args[name],name,1,100))  # Parameterized query.
    if args.get("search"):  # Pencarian teks.
        q = q.where(Product.name.icontains(string(args["search"],"search",1,100),autoescape=True))  # Escape wildcard.
    sort = args.get("sort_by","newest")  # Memilih sort.
    if sort=="rating_desc":  # Sort rating.
        q = q.outerjoin(MerchantRating,MerchantRating.id==Product.merchant_id).order_by(MerchantRating.average_rating.desc().nullslast(),Product.id)  # Join agregat.
    else:  # Sort kolom tetap.
        sorts = {"newest":Product.created_at.desc(),"price_asc":Product.price.asc(),"price_desc":Product.price.desc(),"campus":Product.university.asc(),"category":Product.category.asc()}  # Allowlist kolom.
        require(sort in sorts,"Invalid sort order.")  # Menolak SQL fragment.
        q = q.order_by(sorts[sort],Product.id)  # Memilih ekspresi ORM.
    return jsonify(products=[product_data(p) for p in rows(q)])  # Pagination.

@bp.get("/marketplace/products/<uuid:product_id>")  # Detail produk.
def product(product_id):  # Mengambil listing.
    p = get_or_404(Product,product_id)  # Mengambil produk.
    require(p.active,"Product not found.",404)  # Menolak nonaktif.
    return jsonify(product=product_data(p))  # Mengembalikan produk.

@bp.get("/marketplace/products/mine")  # Katalog sendiri.
@auth("merchant")  # Pemilik toko.
def mine():  # Mengambil listing sendiri.
    return jsonify(products=[product_data(p) for p in rows(db.select(Product).where(Product.merchant_id==g.user["id"]).order_by(Product.id))])  # Termasuk nonaktif.

@bp.post("/marketplace/products")  # Membuat produk.
@auth("merchant")  # Hanya merchant.
def create_product():  # Memvalidasi multipart.
    f = request.form  # Membaca field.
    try:  # Parsing angka.
        price,stock = int(f.get("price","")),int(f.get("stock",""))  # Konversi angka.
    except ValueError:  # Menangani input invalid.
        require(False,"Invalid price or stock.")  # Menolak.
    p = Product(merchant_id=g.user["id"],merchant_identity_id=g.user["identity_id"],university=g.user["university"],name=string(f.get("name"),"name",1,150),description=string(f.get("description"),"description",1,2000),category=enum(f.get("category"),CATEGORIES,"category"),listing_type=enum(f.get("listing_type"),{"secondhand","rental"},"listing_type"),price=integer(price,"price",1),available_stock=integer(stock,"stock",0,100000),image_key=upload_image(request.files.get("file"),"products"))  # Membentuk model.
    db.session.add(p)  # Menyimpan.
    db.session.flush()  # Mendapat ID.
    emit("PRODUCT_CREATED",p.id)  # Audit.
    db.session.commit()  # Commit.
    return jsonify(product=product_data(p)),201  # Response.

@bp.patch("/marketplace/products/<uuid:product_id>")  # Edit produk dan foto opsional.
@auth("merchant")  # Hanya merchant yang terautentikasi.
def update_product(product_id):  # Mendukung JSON lama dan multipart untuk gambar.
    p = get_or_404(Product,product_id,True)  # Lock baris produk selama perubahan.
    require(p.merchant_id==g.user["id"],"Product not found.",404)  # Hanya pemilik produk.
    image = None  # Foto lama tetap digunakan jika tidak ada file baru.
    if request.mimetype == "multipart/form-data":  # Format untuk upload foto.
        allowed = {"stock","price","name","description","category"}  # Field form yang diizinkan.
        require(set(request.form) <= allowed,"Unknown product field.")  # Tolak field di luar allowlist.
        require(all(len(request.form.getlist(key))==1 for key in request.form),"Duplicate product field.")  # Tolak field ganda.
        require(set(request.files)=={"file"} and len(request.files.getlist("file"))==1,"Exactly one image required.")  # Hanya satu foto.
        image = request.files["file"]  # Ambil foto dari field file.
        require(image.filename,"Image required.")  # Tolak file kosong tanpa nama.
        data = request.form.to_dict()  # Salin field form menjadi dictionary.
        for field in ("stock","price"):  # Ubah angka form dari string.
            if field in data:  # Angka hanya diproses bila dikirim.
                try:  # Tangani input noninteger atau terlalu panjang.
                    data[field] = int(data[field])  # Konversi menjadi integer.
                except (ValueError,TypeError):  # Menangani angka yang tidak valid.
                    require(False,f"Invalid {field}.")  # Kembalikan 400.
    else:  # Kompatibel dengan request JSON yang sudah digunakan frontend.
        data = body()  # Membaca JSON object.
        require(set(data) <= {"stock","price","name","description","category","active"},"Unknown product field.")  # Tolak perubahan ID, owner, dan field lain.
    require(bool(data) or image is not None,"No changes supplied.")  # Tolak update kosong.
    changes = {}  # Validasi semua field sebelum menyimpan gambar.
    if "stock" in data:  # Perubahan stok tersedia opsional.
        changes["available_stock"] = integer(data["stock"],"stock",0,100000)  # Tidak mengubah reserved stock.
    if "price" in data:  # Harga baru opsional.
        changes["price"] = integer(data["price"],"price",1)  # IDR positif dalam batas yang diizinkan.
    if "name" in data:  # Nama baru opsional.
        changes["name"] = string(data["name"],"name",1,150)  # Validasi panjang nama.
    if "description" in data:  # Deskripsi baru opsional.
        changes["description"] = string(data["description"],"description",1,2000)  # Validasi teks.
    if "category" in data:  # Kategori baru opsional.
        changes["category"] = enum(data["category"],CATEGORIES,"category")  # Gunakan delapan kategori resmi.
    if "active" in data:  # Aktivasi tetap melalui JSON.
        require(type(data["active"]) is bool,"Invalid active flag.")  # Validasi boolean.
        changes["active"] = data["active"]  # Simpan status baru.
    if image is not None:  # Hanya mengganti foto bila pengguna memilih file.
        changes["image_key"] = upload_image(image,"products")  # Validasi isi file, normalisasi JPEG, simpan privat.
    for field,value in changes.items():  # Terapkan hanya field yang telah divalidasi.
        setattr(p,field,value)  # Update atribut ORM dengan aman.
    emit("PRODUCT_UPDATED",p.id)  # Catat perubahan listing di audit outbox.
    db.session.commit()  # Commit perubahan produk dan audit bersamaan.
    return jsonify(product=product_data(p))  # Kembalikan produk beserta URL foto baru.

@bp.delete("/marketplace/products/<uuid:product_id>")  # Nonaktifkan produk.
@auth("merchant")  # Role merchant.
def delete_product(product_id):  # Soft deletion.
    p = get_or_404(Product,product_id,True)  # Lock.
    require(p.merchant_id==g.user["id"],"Product not found.",404)  # Ownership.
    p.active=False  # Menonaktifkan.
    emit("PRODUCT_HIDDEN",p.id)  # Audit.
    db.session.commit()  # Commit.
    return jsonify(message="Product hidden.")  # Respons.

@bp.get("/marketplace/cart")  # Cart.
@auth("buyer")  # Role buyer.
def cart():  # Mengambil cart pribadi.
    return jsonify(items=[{"id":x.id,"product_id":x.product_id,"quantity":x.quantity,"product":product_data(x.product)} for x in rows(db.select(CartItem).where(CartItem.buyer_id==g.user["id"]).order_by(CartItem.id))])  # Data cart.

@bp.post("/marketplace/cart/items")  # Tambah cart.
@auth("buyer")  # Role buyer.
def add_cart():  # Menyimpan produk.
    data=body()  # JSON.
    p=get_or_404(Product,data.get("product_id"),True)  # Lock produk.
    assert_other(p)  # Larangan self transaction.
    require(p.active,"Product unavailable.",409)  # Validasi.
    qty=integer(data.get("quantity"),"quantity",1,1000)  # Quantity.
    item=db.session.scalar(db.select(CartItem).where(CartItem.buyer_id==g.user["id"],CartItem.product_id==p.id).with_for_update())  # Cari item.
    require(qty+(item.quantity if item else 0)<=p.available_stock,"Insufficient stock.",409)  # Validasi stok.
    if item:  # Item sudah ada.
        item.quantity+=qty  # Tambah quantity.
    else:  # Item baru.
        item=CartItem(buyer_id=g.user["id"],product_id=p.id,quantity=qty)  # Buat item.
        db.session.add(item)  # Simpan.
    db.session.flush()  # ID item.
    emit("CART_UPDATED",item.id)  # Audit.
    db.session.commit()  # Commit.
    return jsonify(message="Cart updated.")  # Respons.

@bp.patch("/marketplace/cart/items/<uuid:item_id>")  # Update cart.
@auth("buyer")  # Role buyer.
def edit_cart(item_id):  # Mengubah kuantitas.
    item=get_or_404(CartItem,item_id,True)  # Lock item.
    require(item.buyer_id==g.user["id"],"Cart item not found.",404)  # Ownership.
    qty=integer(body().get("quantity"),"quantity",1,1000)  # Validasi.
    require(item.product.active and qty<=item.product.available_stock,"Insufficient stock.",409)  # Validasi stok.
    item.quantity=qty  # Mengubah.
    emit("CART_UPDATED",item.id)  # Audit.
    db.session.commit()  # Commit.
    return jsonify(message="Cart updated.")  # Respons.

@bp.delete("/marketplace/cart/items/<uuid:item_id>")  # Hapus cart.
@auth("buyer")  # Role buyer.
def delete_cart(item_id):  # Menghapus item sendiri.
    item=get_or_404(CartItem,item_id,True)  # Lock item.
    require(item.buyer_id==g.user["id"],"Cart item not found.",404)  # Ownership.
    db.session.delete(item)  # Hapus.
    emit("CART_REMOVED",item.id)  # Audit.
    db.session.commit()  # Commit.
    return jsonify(message="Cart item removed.")  # Respons.

@bp.get("/marketplace/wishlist")  # Wishlist.
@auth("buyer")  # Role buyer.
def wishlist():  # Daftar favorit sendiri.
    return jsonify(items=[{"id":x.id,"product":product_data(x.product)} for x in rows(db.select(Wishlist).where(Wishlist.buyer_id==g.user["id"]).order_by(Wishlist.id))])  # Pagination.

@bp.post("/marketplace/wishlist")  # Tambah wishlist.
@auth("buyer")  # Role buyer.
def add_wishlist():  # Menyimpan favorit.
    p=get_or_404(Product,body().get("product_id"))  # Produk.
    assert_other(p)  # Self check.
    require(p.active,"Product unavailable.",409)  # Produk aktif.
    existing=db.session.scalar(db.select(Wishlist).where(Wishlist.buyer_id==g.user["id"],Wishlist.product_id==p.id))  # Deduplikasi.
    if not existing:  # Jika belum ada.
        db.session.add(Wishlist(buyer_id=g.user["id"],product_id=p.id))  # Simpan.
        emit("WISHLIST_ADDED",p.id)  # Audit.
        db.session.commit()  # Commit.
    return jsonify(message="Wishlist updated.")  # Respons.

@bp.delete("/marketplace/wishlist/<uuid:product_id>")  # Hapus wishlist.
@auth("buyer")  # Role buyer.
def delete_wishlist(product_id):  # Hapus favorit sendiri.
    db.session.execute(db.delete(Wishlist).where(Wishlist.buyer_id==g.user["id"],Wishlist.product_id==str(product_id)))  # Delete terikat pemilik.
    emit("WISHLIST_REMOVED",str(product_id))  # Audit.
    db.session.commit()  # Commit.
    return jsonify(message="Wishlist updated.")  # Respons.

@bp.post("/marketplace/payment-methods")  # Tambah metode.
@auth("merchant")  # Role merchant.
def add_payment():  # Transfer atau COD.
    data=body()  # JSON.
    kind=enum(data.get("method_type"),{"bank_transfer","cod"},"method_type")  # Allowlist.
    method=PaymentMethod(merchant_id=g.user["id"],method_type=kind)  # Metode baru.
    if kind=="bank_transfer":  # Rekening bank.
        method.bank_name=string(data.get("bank_name"),"bank_name",1,100)  # Nama bank.
        method.account_holder=string(data.get("account_holder"),"account_holder",1,120)  # Nama penerima.
        method.account_number=string(data.get("account_number"),"account_number",1,50)  # Nomor rekening.
        require(method.account_number.isdigit(),"Invalid account number.")  # Memeriksa digit.
    db.session.add(method)  # Simpan.
    db.session.flush()  # ID.
    emit("PAYMENT_METHOD_CREATED",method.id)  # Audit.
    db.session.commit()  # Commit.
    return jsonify(payment_method=payment_data(method)),201  # Respons.

@bp.post("/marketplace/payment-methods/qris")  # Tambah QRIS.
@auth("merchant")  # Role merchant.
def qris():  # Upload QRIS privat.
    method=PaymentMethod(merchant_id=g.user["id"],method_type="qris",qris_key=upload_image(request.files.get("file"),"qris"))  # Simpan gambar.
    db.session.add(method)  # Menyimpan.
    db.session.flush()  # ID.
    emit("PAYMENT_METHOD_CREATED",method.id)  # Audit.
    db.session.commit()  # Commit.
    return jsonify(payment_method=payment_data(method)),201  # Respons.

@bp.get("/marketplace/payment-methods/mine")  # Metode sendiri.
@auth("merchant")  # Role merchant.
def my_methods():  # Menampilkan metadata.
    return jsonify(payment_methods=[payment_data(x) for x in rows(db.select(PaymentMethod).where(PaymentMethod.merchant_id==g.user["id"],PaymentMethod.active.is_(True)).order_by(PaymentMethod.id))])  # List.

@bp.get("/marketplace/payment-methods/merchant/<uuid:merchant_id>")  # Metode merchant.
@auth("buyer","merchant")  # Akun aktif.
def merchant_methods(merchant_id):  # Menampilkan tipe tanpa rekening.
    return jsonify(payment_methods=[payment_data(x) for x in rows(db.select(PaymentMethod).where(PaymentMethod.merchant_id==str(merchant_id),PaymentMethod.active.is_(True)).order_by(PaymentMethod.id))])  # List.

@bp.delete("/marketplace/payment-methods/<uuid:method_id>")  # Hapus metode.
@auth("merchant")  # Role merchant.
def delete_method(method_id):  # Soft delete metode sendiri.
    m=get_or_404(PaymentMethod,method_id,True)  # Lock.
    require(m.merchant_id==g.user["id"],"Method not found.",404)  # Ownership.
    m.active=False  # Menonaktifkan.
    emit("PAYMENT_METHOD_HIDDEN",m.id)  # Audit.
    db.session.commit()  # Commit.
    return jsonify(message="Payment method hidden.")  # Respons.

@bp.put("/marketplace/internal/ratings/<uuid:account_id>")  # Update cache reputasi.
def sync_rating(account_id):  # Menyimpan agregat versi terbaru.
    data=body()  # Payload.
    count=integer(data.get("review_count"),"review_count")  # Validasi jumlah.
    version=integer(data.get("version"),"version",1)  # Versi.
    rating=data.get("average_rating")  # Rating.
    require(type(rating) in (int,float) and 0<=rating<=5,"Invalid rating.")  # Validasi.
    stmt=insert(MerchantRating).values(id=str(account_id),average_rating=rating,review_count=count,version=version)  # Siapkan upsert.
    db.session.execute(stmt.on_conflict_do_update(index_elements=["id"],set_={"average_rating":rating,"review_count":count,"version":version},where=MerchantRating.version<version))  # Hanya update versi terbaru.
    db.session.commit()  # Commit.
    return jsonify(message="Rating synchronized.")  # Respons.
