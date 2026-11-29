"""Model katalog, inventaris, checkout, dan transaksi."""
from common.core import db, new_id, utcnow  # ORM dan timestamp.

class Product(db.Model):  # Produk merchant.
    __tablename__ = "products"  # Nama tabel.
    id = db.Column(db.String(36),primary_key=True,default=new_id)  # ID unik.
    merchant_id = db.Column(db.String(36),nullable=False,index=True)  # Referensi akun Auth.
    merchant_identity_id = db.Column(db.String(36),nullable=False,index=True)  # Identitas untuk larangan self-transaction.
    university = db.Column(db.String(10),nullable=False,index=True)  # Kampus merchant.
    name = db.Column(db.String(150),nullable=False)  # Nama barang.
    description = db.Column(db.Text,nullable=False)  # Deskripsi barang.
    category = db.Column(db.String(40),nullable=False,index=True)  # Kategori.
    listing_type = db.Column(db.String(20),nullable=False)  # Secondhand atau rental.
    price = db.Column(db.BigInteger,nullable=False)  # Harga IDR per unit/per hari.
    available_stock = db.Column(db.Integer,nullable=False)  # Stok siap pesan.
    reserved_stock = db.Column(db.Integer,default=0,nullable=False)  # Stok ditahan.
    active = db.Column(db.Boolean,default=True,nullable=False)  # Soft deletion.
    image_key = db.Column(db.String(200),nullable=False)  # Object storage key.
    created_at = db.Column(db.DateTime(timezone=True),default=utcnow,nullable=False)  # Waktu listing.
    __table_args__ = (db.CheckConstraint("available_stock >= 0 AND reserved_stock >= 0 AND price > 0"),)  # Invariant stok.

class MerchantRating(db.Model):  # Cache agregat reputasi.
    __tablename__ = "merchant_ratings"  # Nama tabel.
    id = db.Column(db.String(36),primary_key=True)  # ID merchant.
    average_rating = db.Column(db.Float,default=0,nullable=False)  # Rating rata-rata.
    review_count = db.Column(db.Integer,default=0,nullable=False)  # Jumlah review.
    version = db.Column(db.Integer,default=0,nullable=False)  # Versi agregat.

class CartItem(db.Model):  # Barang dalam keranjang.
    __tablename__ = "cart_items"  # Nama tabel.
    id = db.Column(db.String(36),primary_key=True,default=new_id)  # ID unik.
    buyer_id = db.Column(db.String(36),nullable=False,index=True)  # Pemilik.
    product_id = db.Column(db.String(36),db.ForeignKey("products.id"),nullable=False)  # Produk.
    quantity = db.Column(db.Integer,nullable=False)  # Jumlah.
    product = db.relationship(Product)  # Relasi ORM.
    __table_args__ = (db.UniqueConstraint("buyer_id","product_id"),db.CheckConstraint("quantity > 0"))  # Mencegah duplikasi dan kuantitas negatif.

class Wishlist(db.Model):  # Produk favorit.
    __tablename__ = "wishlist"  # Nama tabel.
    id = db.Column(db.String(36),primary_key=True,default=new_id)  # ID unik.
    buyer_id = db.Column(db.String(36),nullable=False,index=True)  # Pemilik.
    product_id = db.Column(db.String(36),db.ForeignKey("products.id"),nullable=False)  # Produk.
    product = db.relationship(Product)  # Relasi.
    __table_args__ = (db.UniqueConstraint("buyer_id","product_id"),)  # Satu favorit per produk.

class PaymentMethod(db.Model):  # Metode pembayaran merchant.
    __tablename__ = "payment_methods"  # Nama tabel.
    id = db.Column(db.String(36),primary_key=True,default=new_id)  # ID unik.
    merchant_id = db.Column(db.String(36),nullable=False,index=True)  # Pemilik rekening.
    method_type = db.Column(db.String(20),nullable=False)  # Transfer/QRIS/COD.
    bank_name = db.Column(db.String(100))  # Bank.
    account_number = db.Column(db.String(50))  # Nomor rekening.
    account_holder = db.Column(db.String(120))  # Pemilik rekening.
    qris_key = db.Column(db.String(200))  # QRIS privat.
    active = db.Column(db.Boolean,default=True,nullable=False)  # Soft delete.

class Order(db.Model):  # Pesanan multi-produk satu merchant.
    __tablename__ = "orders"  # Nama tabel.
    id = db.Column(db.String(36),primary_key=True,default=new_id)  # ID unik.
    buyer_id = db.Column(db.String(36),nullable=False,index=True)  # Akun buyer.
    merchant_id = db.Column(db.String(36),nullable=False,index=True)  # Akun merchant.
    buyer_identity_id = db.Column(db.String(36),nullable=False)  # Identitas buyer.
    merchant_identity_id = db.Column(db.String(36),nullable=False)  # Identitas merchant.
    listing_type = db.Column(db.String(20),nullable=False)  # Jenis transaksi.
    status = db.Column(db.String(30),default="pending",nullable=False,index=True)  # State machine.
    total_amount = db.Column(db.BigInteger,nullable=False)  # Total dari snapshot harga.
    payment_method_id = db.Column(db.String(36),db.ForeignKey("payment_methods.id"),nullable=False)  # Metode.
    payment_snapshot = db.Column(db.JSON,nullable=False)  # Snapshot metode pembayaran.
    expires_at = db.Column(db.DateTime(timezone=True),index=True)  # Batas bayar.
    created_at = db.Column(db.DateTime(timezone=True),default=utcnow,nullable=False)  # Waktu order.
    completed_at = db.Column(db.DateTime(timezone=True))  # Waktu selesai.
    idempotency_key = db.Column(db.String(36),nullable=False)  # Identifier deduplikasi.
    request_hash = db.Column(db.String(64),nullable=False)  # Hash payload asli.
    buyer_hidden = db.Column(db.Boolean,default=False,nullable=False)  # Riwayat privat buyer.
    merchant_hidden = db.Column(db.Boolean,default=False,nullable=False)  # Riwayat privat merchant.
    reserved = db.Column(db.Boolean,default=False,nullable=False)  # Menandai stok ditahan.
    allocated = db.Column(db.Boolean,default=False,nullable=False)  # Menandai stok keluar.
    items = db.relationship("OrderItem",backref="order",lazy="selectin")  # Detail produk.
    __table_args__ = (db.UniqueConstraint("buyer_id","idempotency_key"),db.CheckConstraint("buyer_identity_id <> merchant_identity_id AND total_amount > 0"))  # Invariant order.

class OrderItem(db.Model):  # Snapshot barang pada order.
    __tablename__ = "order_items"  # Nama tabel.
    id = db.Column(db.String(36),primary_key=True,default=new_id)  # ID unik.
    order_id = db.Column(db.String(36),db.ForeignKey("orders.id"),nullable=False,index=True)  # FK order.
    product_id = db.Column(db.String(36),db.ForeignKey("products.id"),nullable=False)  # FK produk.
    product_name = db.Column(db.String(150),nullable=False)  # Snapshot nama.
    quantity = db.Column(db.Integer,nullable=False)  # Unit.
    unit_price = db.Column(db.BigInteger,nullable=False)  # Snapshot harga.
    rental_start_at = db.Column(db.DateTime(timezone=True))  # Awal sewa.
    due_at = db.Column(db.DateTime(timezone=True))  # Batas kembali.
    returned = db.Column(db.Boolean,default=False,nullable=False)  # Pengembalian diverifikasi.
    __table_args__ = (db.UniqueConstraint("order_id","product_id"),db.CheckConstraint("quantity > 0 AND unit_price > 0"))  # Constraint.

class Evidence(db.Model):  # Bukti pembayaran/serah terima/kembali.
    __tablename__ = "evidence"  # Nama tabel.
    id = db.Column(db.String(36),primary_key=True,default=new_id)  # ID bukti.
    order_id = db.Column(db.String(36),db.ForeignKey("orders.id"),nullable=False,index=True)  # FK order.
    item_id = db.Column(db.String(36),db.ForeignKey("order_items.id"))  # FK item opsional.
    uploader_id = db.Column(db.String(36),nullable=False)  # Pengunggah.
    evidence_type = db.Column(db.String(20),nullable=False)  # Jenis bukti.
    object_key = db.Column(db.String(200),nullable=False)  # Key storage privat.
    status = db.Column(db.String(20),default="pending",nullable=False)  # Status bukti.
    note = db.Column(db.Text)  # Catatan verifikasi.
    created_at = db.Column(db.DateTime(timezone=True),default=utcnow,nullable=False)  # Waktu upload.

class OrderEvent(db.Model):  # Riwayat perubahan order.
    __tablename__ = "order_events"  # Nama tabel.
    id = db.Column(db.String(36),primary_key=True,default=new_id)  # ID event.
    order_id = db.Column(db.String(36),db.ForeignKey("orders.id"),nullable=False,index=True)  # FK order.
    action = db.Column(db.String(40),nullable=False)  # Aksi.
    created_at = db.Column(db.DateTime(timezone=True),default=utcnow,nullable=False)  # Waktu.

class Dispute(db.Model):  # Sengketa transaksi.
    __tablename__ = "disputes"  # Nama tabel.
    id = db.Column(db.String(36),primary_key=True,default=new_id)  # ID sengketa.
    order_id = db.Column(db.String(36),db.ForeignKey("orders.id"),nullable=False,unique=True)  # FK order.
    reason = db.Column(db.Text,nullable=False)  # Kronologi.
    previous_status = db.Column(db.String(30),nullable=False)  # Status sebelum dispute.
    status = db.Column(db.String(20),default="open",nullable=False)  # Status.
    resolution = db.Column(db.String(40))  # Keputusan.
    note = db.Column(db.Text)  # Alasan moderator.
