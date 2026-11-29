"""State machine dan serialisasi Marketplace."""
import math  # Menghitung durasi sewa.
from flask import g  # Identitas request.
from common.core import db, require, serialize, get_or_404, utcnow, emit, uid, internal_call  # Utilitas.
from common.storage import signed_url  # URL gambar sementara.
from marketplace_service.models import Product, MerchantRating, Order, OrderItem, OrderEvent, Evidence  # Model transaksi.

TERMINAL = {"completed","rejected","cancelled","expired"}  # Status selesai.

def product_data(p):  # Serialisasi produk.
    rating = db.session.get(MerchantRating, p.merchant_id)  # Mengambil rating merchant.

    merchant = internal_call(  # Mengambil profil merchant dari Auth Service.
        "auth",
        "GET",
        f"/auth/internal/accounts/{p.merchant_id}"
    )["user"]

    return {
        **serialize(
            p, "id", "name", "description", "category",
            "listing_type", "price", "available_stock",
            "reserved_stock", "merchant_id", "university",
            "active", "created_at"
        ),  # Mengambil informasi produk.
        "merchant_name": merchant["full_name"],  # Mengirim nama merchant.
        "image_url": signed_url(p.image_key),  # Menghasilkan URL gambar.
        "merchant_rating": rating.average_rating if rating else None
    }  # Mengembalikan data produk.

def payment_data(method, private=False):  # Serialisasi metode.
    result = serialize(method,"id","method_type","bank_name")  # Metadata publik.
    if private:  # Mengizinkan detail hanya untuk pemilik/pihak order.
        result.update(serialize(method,"account_holder","account_number","qris_key"))  # Snapshot sensitif internal.
    return result  # Mengembalikan informasi.

def item_data(item):  # Serialisasi item order.
    return serialize(item,"id","product_id","product_name","quantity","unit_price","rental_start_at","due_at","returned")  # Snapshot.

def order_data(order, role=None):  # Serialisasi order tanpa detail rekening.
    result = serialize(order,"id","buyer_id","merchant_id","buyer_identity_id","merchant_identity_id","listing_type","status","total_amount","payment_method_id","expires_at","created_at","completed_at")  # Field aman.
    result.update(items=[item_data(item) for item in order.items],payment_method_type=order.payment_snapshot["method_type"])  # Menyertakan item.
    if role:  # Menyediakan kemampuan UI.
        result["allowed_actions"] = actions(order,role)  # Menentukan tombol.
    return result  # Response order.

def actions(order,role):  # Menentukan kemampuan berdasarkan status.
    s = order.status  # Status saat ini.
    if s in TERMINAL:  # Order selesai.
        return ["hide"]+(["review"] if s=="completed" else []) if role in {"buyer","merchant"} else []  # Hanya riwayat/review.
    if role=="buyer":  # Aksi buyer.
        mapping={"pending":["cancel"],"awaiting_payment":["payment_details","confirm_cod" if order.payment_snapshot["method_type"]=="cod" else "payment"],"awaiting_handover":["handover","dispute"],"rental_active":["return","dispute"],"payment_submitted":["dispute"],"handover_submitted":["dispute"],"return_submitted":["return","dispute"]}  # State map.
    elif role=="merchant":  # Aksi merchant.
        mapping={"pending":["approve","reject"],"awaiting_payment":["dispute"],"payment_submitted":["verify","dispute"],"awaiting_handover":["dispute"],"handover_submitted":["verify","dispute"],"rental_active":["verify","dispute"],"return_submitted":["verify","dispute"]}  # State map.
    else:  # Moderator menggunakan resolver.
        mapping={}  # Tidak menampilkan aksi normal.
    return mapping.get(s,[])  # Menolak status tidak dikenal.

def owned_order(id, lock=False, moderator=False):  # Menegakkan ownership.
    order = get_or_404(Order,id,lock)  # Mengambil dan bila perlu mengunci order.
    require(g.user["id"] in (order.buyer_id,order.merchant_id) or (moderator and g.user["role"]=="moderator"),"Order not found.",404)  # BOLA protection.
    return order  # Mengembalikan order.

def assert_other(product):  # Mencegah self transaction.
    require(product.merchant_identity_id!=g.user["identity_id"],"Self transaction forbidden.",403)  # Membandingkan identitas.

def assert_active_merchant(product):  # Memeriksa status terkini merchant.
    merchant = internal_call("auth","GET",f"/auth/internal/accounts/{product.merchant_id}")["user"]  # Membaca Auth.
    require(merchant["status"]=="active" and merchant["role"]=="merchant","Merchant unavailable.",409)  # Menolak akun diblokir.

def locked_products(order):  # Mengunci seluruh produk dengan urutan stabil.
    ids = sorted(item.product_id for item in order.items)  # Mengurangi deadlock.
    products = db.session.scalars(db.select(Product).where(Product.id.in_(ids)).order_by(Product.id).with_for_update()).all()  # Lock row PostgreSQL.
    require(len(products)==len(ids),"Product unavailable.",409)  # Memeriksa produk.
    return {p.id:p for p in products}  # Peta produk.

def reserve(order):  # Memindahkan stok tersedia ke reserved.
    require(not order.reserved and not order.allocated,"Order already reserved.",409)  # Mencegah reservasi ganda.
    products = locked_products(order)  # Lock semua produk.
    for item in order.items:  # Memeriksa seluruh item.
        p = products[item.product_id]  # Mengambil produk.
        require(p.active and p.available_stock>=item.quantity,"Insufficient stock.",409)  # Validasi stok.
        p.available_stock -= item.quantity  # Mengurangi stok tersedia.
        p.reserved_stock += item.quantity  # Menahan stok.
    order.reserved = True  # Menandai reservasi.

def release(order):  # Mengembalikan stok reserved.
    if not order.reserved:  # Menangani idempotensi.
        return  # Tidak ada stok ditahan.
    products = locked_products(order)  # Lock produk.
    for item in order.items:  # Melepas setiap item.
        p = products[item.product_id]  # Mengambil produk.
        require(p.reserved_stock>=item.quantity,"Stock invariant failed.",409)  # Guard.
        p.reserved_stock -= item.quantity  # Mengurangi reserved.
        p.available_stock += item.quantity  # Mengembalikan stok.
    order.reserved = False  # Menandai released.

def allocate(order):  # Menyelesaikan reservasi ketika bukti diverifikasi.
    require(order.reserved and not order.allocated,"No reserved stock.",409)  # Menolak double allocation.
    products = locked_products(order)  # Lock produk.
    for item in order.items:  # Mengurangi stok fisik tertahan.
        p = products[item.product_id]  # Mengambil produk.
        require(p.reserved_stock>=item.quantity,"Stock invariant failed.",409)  # Guard.
        p.reserved_stock -= item.quantity  # Mengeluarkan stok dari reserved.
    order.reserved,order.allocated = False,True  # Menandai stok keluar.

def event(order, action, recipients=(), message=None):  # Mencatat event transaksi.
    db.session.add(OrderEvent(order_id=order.id,action=action))  # Menyimpan event lokal.
    emit(action,order.id,recipients,message)  # Menambah outbox.

def finish(order):  # Menandai transaksi selesai.
    order.status,order.completed_at = "completed",utcnow()  # Simpan status akhir.
    event(order,"ORDER_COMPLETED",[order.buyer_id,order.merchant_id],"Transaction completed. You can leave a review.")  # Mengirim notifikasi.

def expire_orders():  # Worker untuk pesanan lewat deadline.
    orders = db.session.scalars(db.select(Order).where(Order.status=="awaiting_payment",Order.expires_at<=utcnow()).with_for_update(skip_locked=True).limit(50)).all()  # Lock pesanan expired.
    for order in orders:  # Memproses expiry.
        release(order)  # Mengembalikan reserved stock.
        order.status = "expired"  # Menandai expired.
        event(order,"ORDER_EXPIRED",[order.buyer_id,order.merchant_id])  # Notifikasi.
    db.session.commit()  # Commit batch.
    return len(orders)  # Jumlah expired.
