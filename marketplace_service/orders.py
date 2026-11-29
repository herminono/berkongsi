"""Checkout, persetujuan, bukti, dan dispute."""
import json  # Membentuk payload canonical.
import hashlib  # Membuat hash idempotency.
import math  # Menghitung hari sewa.
from datetime import timedelta  # Waktu expiry.
from flask import Blueprint, jsonify, request, g  # Flask.
from common.core import db, body, auth, require, enum, integer, string, uid, get_or_404, rows, serialize, utcnow, parse_date, internal_call  # Utilitas.
from common.storage import upload_image, signed_url  # Gambar.
from marketplace_service.models import Product, Order, OrderItem, PaymentMethod, Evidence, OrderEvent, Dispute  # Model.
from marketplace_service.logic import TERMINAL, order_data, owned_order, assert_other, assert_active_merchant, payment_data, reserve, release, allocate, event, finish, locked_products  # State machine.

bp = Blueprint("orders",__name__)  # Blueprint pesanan.

@bp.post("/marketplace/orders")  # Membuat order.
@auth("buyer")  # Hanya buyer.
def create_order():  # Memvalidasi checkout.
    data=body()  # Payload.
    idem=uid(data.get("idempotency_key"))  # Key unik.
    fingerprint=hashlib.sha256(json.dumps(data,sort_keys=True,separators=(",",":")).encode()).hexdigest()  # Hash payload.
    old=db.session.scalar(db.select(Order).where(Order.buyer_id==g.user["id"],Order.idempotency_key==idem))  # Mencari request lama.
    if old:  # Retry.
        require(old.request_hash==fingerprint,"Idempotency key payload mismatch.",409)  # Memastikan payload sama.
        return jsonify(order=order_data(old,"buyer"))  # Mengembalikan order sebelumnya.
    inputs=data.get("items")  # Mengambil daftar barang.
    require(isinstance(inputs,list) and 1<=len(inputs)<=20 and all(isinstance(x,dict) for x in inputs),"Invalid items.")  # Membatasi item.
    ids=[uid(x.get("product_id")) for x in inputs]  # ID produk.
    require(len(ids)==len(set(ids)),"Duplicate product.")  # Mencegah duplikasi.
    products={p.id:p for p in db.session.scalars(db.select(Product).where(Product.id.in_(ids))).all()}  # Query semua produk.
    require(len(products)==len(ids),"Product unavailable.",404)  # Memeriksa semua.
    first=products[ids[0]]  # Referensi merchant.
    assert_active_merchant(first)  # Memeriksa akun merchant.
    method=get_or_404(PaymentMethod,data.get("payment_method_id"))  # Memilih metode.
    require(method.active and method.merchant_id==first.merchant_id,"Invalid payment method.")  # Ownership metode.
    order=Order(buyer_id=g.user["id"],buyer_identity_id=g.user["identity_id"],merchant_id=first.merchant_id,merchant_identity_id=first.merchant_identity_id,listing_type=first.listing_type,total_amount=0,payment_method_id=method.id,payment_snapshot=payment_data(method,True),idempotency_key=idem,request_hash=fingerprint)  # Menyiapkan order.
    for raw,pid in zip(inputs,ids):  # Memproses item.
        p=products[pid]  # Produk.
        assert_other(p)  # Larangan self.
        qty=integer(raw.get("quantity"),"quantity",1,1000)  # Quantity valid.
        require(p.active and p.available_stock>=qty and p.merchant_id==first.merchant_id and p.listing_type==first.listing_type,"Items must be available, same merchant and type.",409)  # Aturan order.
        start,due,days=None,None,1  # Default secondhand.
        if p.listing_type=="rental":  # Rental memakai rentang waktu.
            start,due=parse_date(raw.get("rental_start_at")),parse_date(raw.get("due_at"))  # Timestamp.
            require(utcnow()<start<due and due-start<=timedelta(days=90),"Invalid rental period.")  # Batas periode.
            days=math.ceil((due-start).total_seconds()/86400)  # Tarif per 24 jam dibulatkan atas.
        order.total_amount+=p.price*qty*days  # Menghitung total dari DB.
        order.items.append(OrderItem(product_id=p.id,product_name=p.name,quantity=qty,unit_price=p.price,rental_start_at=start,due_at=due))  # Snapshot item.
    db.session.add(order)  # Menyimpan pesanan.
    db.session.flush()  # Mendapat ID.
    event(order,"ORDER_CREATED",[order.merchant_id])  # Notifikasi merchant.
    db.session.commit()  # Commit.
    return jsonify(order=order_data(order,"buyer")),201  # Response.

@bp.get("/marketplace/orders")  # Daftar order.
@auth("buyer","merchant")  # Peserta transaksi.
def list_orders():  # Menampilkan order sendiri.
    buyer=g.user["role"]=="buyer"  # Menentukan peran.
    q=db.select(Order).where((Order.buyer_id if buyer else Order.merchant_id)==g.user["id"],(Order.buyer_hidden if buyer else Order.merchant_hidden).is_(False))  # Ownership.
    if request.args.get("status"):  # Filter opsional.
        q=q.where(Order.status==string(request.args["status"],"status",1,30))  # Filter parameterized.
    return jsonify(orders=[order_data(x,g.user["role"]) for x in rows(q.order_by(Order.created_at.desc()))])  # Pagination.

@bp.get("/marketplace/orders/dashboard")  # Statistik merchant.
@auth("merchant")  # Role merchant.
def dashboard():  # Menghitung statistik langsung dari DB.
    values=dict(db.session.execute(db.select(Order.status,db.func.count(Order.id)).where(Order.merchant_id==g.user["id"]).group_by(Order.status)).all())  # Group by.
    return jsonify(dashboard={"total_orders":sum(values.values()),"pending_orders":values.get("pending",0),"awaiting_payment":values.get("awaiting_payment",0),"completed_orders":values.get("completed",0),"by_status":values})  # Response statistik.

@bp.get("/marketplace/orders/<uuid:order_id>")  # Detail.
@auth()  # Role akun.
def detail(order_id):  # Mengambil detail.
    return jsonify(order=order_data(owned_order(order_id,moderator=True),g.user["role"]))  # Otorisasi.

@bp.post("/marketplace/orders/<uuid:order_id>/approve")  # Approve pesanan.
@auth("merchant")  # Merchant.
def approve(order_id):  # Reservasi stok atomik.
    order=owned_order(order_id,True)  # Lock order.
    require(order.status=="pending","Order is not pending.",409)  # State guard.
    buyer=internal_call("auth","GET",f"/auth/internal/accounts/{order.buyer_id}")["user"]  # Status buyer terkini.
    require(buyer["status"]=="active","Buyer unavailable.",409)  # Menolak akun inactive.
    require(all(not x.rental_start_at or x.rental_start_at>utcnow() for x in order.items),"Rental start has passed.",409)  # Validasi jadwal.
    reserve(order)  # Memindahkan stok.
    order.status="awaiting_payment"  # Status.
    order.expires_at=utcnow()+timedelta(hours=1)  # Deadline server.
    event(order,"ORDER_APPROVED",[order.buyer_id],"Order approved. Submit payment or confirm COD within one hour.")  # Outbox.
    db.session.commit()  # Commit stok dan pesanan.
    return jsonify(order=order_data(order,"merchant"))  # Respons.

@bp.post("/marketplace/orders/<uuid:order_id>/reject")  # Reject.
@auth("merchant")  # Merchant.
def reject(order_id):  # Menolak pending.
    order=owned_order(order_id,True)  # Lock.
    require(order.status=="pending","Order is not pending.",409)  # State guard.
    string(body().get("reason"),"reason",1,1000)  # Memerlukan alasan.
    order.status="rejected"  # Menandai.
    event(order,"ORDER_REJECTED",[order.buyer_id])  # Notifikasi.
    db.session.commit()  # Commit.
    return jsonify(order=order_data(order,"merchant"))  # Respons.

@bp.post("/marketplace/orders/<uuid:order_id>/cancel")  # Cancel.
@auth("buyer")  # Buyer.
def cancel(order_id):  # Membatalkan sebelum pembayaran.
    order=owned_order(order_id,True)  # Lock.
    require(order.status in {"pending","awaiting_payment"},"Order cannot be cancelled.",409)  # State guard.
    release(order)  # Mengembalikan reserved.
    order.status="cancelled"  # Menandai.
    event(order,"ORDER_CANCELLED",[order.merchant_id])  # Notifikasi.
    db.session.commit()  # Commit.
    return jsonify(order=order_data(order,"buyer"))  # Respons.

def payable(order):  # Memeriksa deadline pembayaran.
    require(order.status=="awaiting_payment" and order.expires_at and utcnow()<order.expires_at,"Payment window unavailable.",409)  # Menggunakan jam server.

@bp.get("/marketplace/orders/<uuid:order_id>/payment-details")  # Informasi pembayaran.
@auth("buyer")  # Hanya buyer order.
def details(order_id):  # Memperlihatkan rekening setelah approval.
    order=owned_order(order_id)  # Ownership.
    payable(order)  # Memeriksa deadline.
    payment=dict(order.payment_snapshot)  # Menyalin snapshot.
    key=payment.pop("qris_key",None)  # Menyembunyikan key.
    if key:  # Jika QRIS.
        payment["qris_url"]=signed_url(key)  # Signed URL.
    return jsonify(payment_details=payment)  # Respons.

@bp.post("/marketplace/orders/<uuid:order_id>/confirm-cod")  # Konfirmasi COD.
@auth("buyer")  # Buyer.
def cod(order_id):  # Menyetujui metode COD.
    order=owned_order(order_id,True)  # Lock.
    payable(order)  # Deadline.
    require(order.payment_snapshot["method_type"]=="cod","Not a COD order.",409)  # Metode.
    order.status="awaiting_handover"  # Menunggu serah terima.
    event(order,"COD_CONFIRMED",[order.merchant_id])  # Notifikasi.
    db.session.commit()  # Mempertahankan reserve sampai bukti COD.
    return jsonify(order=order_data(order,"buyer"))  # Respons.

def add_evidence(order,kind,item=None):  # Memproses bukti baru.
    pending=db.session.scalar(db.select(Evidence).where(Evidence.order_id==order.id,Evidence.evidence_type==kind,Evidence.item_id==(item.id if item else None),Evidence.status=="pending"))  # Mendeteksi duplikasi.
    require(not pending,"Evidence already pending.",409)  # Menolak bukti ganda.
    evidence=Evidence(order_id=order.id,item_id=item.id if item else None,uploader_id=g.user["id"],evidence_type=kind,object_key=upload_image(request.files.get("file"),"evidence"))  # Membuat evidence.
    db.session.add(evidence)  # Simpan.
    order.status={"payment":"payment_submitted","handover":"handover_submitted","return":"return_submitted"}[kind]  # Memperbarui state.
    db.session.flush()  # ID bukti.
    event(order,f"{kind.upper()}_SUBMITTED",[order.merchant_id])  # Notifikasi.
    db.session.commit()  # Commit.
    return jsonify(evidence=serialize(evidence,"id","evidence_type","status")),201  # Respons.

@bp.post("/marketplace/orders/<uuid:order_id>/evidence/payment")  # Upload bukti bayar.
@auth("buyer")  # Buyer.
def payment(order_id):  # Menyerahkan bukti.
    order=owned_order(order_id,True)  # Lock.
    payable(order)  # Memeriksa expiry.
    require(order.payment_snapshot["method_type"]!="cod","COD uses handover evidence.",409)  # Metode.
    return add_evidence(order,"payment")  # Menyimpan.

@bp.post("/marketplace/orders/<uuid:order_id>/evidence/handover")  # Bukti serah terima.
@auth("buyer")  # Buyer.
def handover(order_id):  # Mencatat barang diterima.
    order=owned_order(order_id,True)  # Lock.
    require(order.status=="awaiting_handover","Handover unavailable.",409)  # State.
    return add_evidence(order,"handover")  # Simpan bukti.

@bp.post("/marketplace/orders/<uuid:order_id>/items/<uuid:item_id>/evidence/return")  # Bukti rental.
@auth("buyer")  # Buyer.
def return_evidence(order_id,item_id):  # Menyerahkan bukti pengembalian.
    order=owned_order(order_id,True)  # Lock.
    item=get_or_404(OrderItem,item_id)  # Item.
    require(item.order_id==order.id and not item.returned and order.listing_type=="rental" and order.status in {"rental_active","return_submitted"},"Return unavailable.",409)  # State guard.
    return add_evidence(order,"return",item)  # Simpan.

@bp.post("/marketplace/orders/<uuid:order_id>/evidence/<uuid:evidence_id>/verify")  # Verifikasi bukti.
@auth("merchant")  # Merchant.
def verify(order_id,evidence_id):  # Memverifikasi foto.
    order=owned_order(order_id,True)  # Lock.
    e=get_or_404(Evidence,evidence_id,True)  # Lock evidence.
    require(e.order_id==order.id and e.status=="pending" and e.uploader_id!=g.user["id"],"Evidence unavailable.",409)  # Ownership dan state.
    require(order.status=={"payment":"payment_submitted","handover":"handover_submitted","return":"return_submitted"}[e.evidence_type],"Order state mismatch.",409)  # Sinkronisasi.
    data=body()  # JSON.
    approved=data.get("approved")  # Keputusan.
    require(type(approved) is bool,"Approved must be boolean.")  # Validasi.
    e.note=string(data.get("note",""),"note",0 if approved else 1,1000)  # Catatan.
    e.status="approved" if approved else "rejected"  # Status bukti.
    if e.evidence_type=="payment":  # Bukti pembayaran.
        if approved:  # Pembayaran valid.
            allocate(order)  # Mengeluarkan reserved stock.
            order.status="awaiting_handover"  # Lanjut.
        elif order.expires_at<=utcnow():  # Deadline telah berlalu.
            release(order)  # Mengembalikan stok.
            order.status="expired"  # Expired.
        else:  # Masih dalam deadline.
            order.status="awaiting_payment"  # Izinkan submit lagi.
    elif e.evidence_type=="handover":  # Bukti serah terima.
        if approved:  # Bukti valid.
            if order.reserved:  # COD.
                allocate(order)  # Mengeluarkan stok.
            if order.listing_type=="rental":  # Rental.
                order.status="rental_active"  # Menunggu pengembalian.
            else:  # Secondhand.
                finish(order)  # Selesai.
        else:  # Bukti tidak valid.
            order.status="awaiting_handover"  # Izinkan ulang.
    else:  # Bukti rental.
        item=get_or_404(OrderItem,e.item_id)  # Item.
        if approved and not item.returned:  # Pengembalian valid.
            p=locked_products(order)[item.product_id]  # Lock produk.
            p.available_stock+=item.quantity  # Mengembalikan stok.
            item.returned=True  # Menandai item dikembalikan.
        if all(x.returned for x in order.items):  # Semua barang kembali.
            finish(order)  # Selesai.
        else:  # Belum selesai.
            more=db.session.scalar(db.select(Evidence.id).where(Evidence.order_id==order.id,Evidence.evidence_type=="return",Evidence.status=="pending").limit(1))  # Memeriksa bukti lain.
            order.status="return_submitted" if more else "rental_active"  # Menyesuaikan state.
    event(order,f"{e.evidence_type.upper()}_{e.status.upper()}",[order.buyer_id])  # Notifikasi.
    db.session.commit()  # Commit.
    return jsonify(order=order_data(order,"merchant"))  # Respons.

@bp.get("/marketplace/orders/<uuid:order_id>/evidence")  # Daftar bukti.
@auth()  # Peserta atau moderator.
def evidence_list(order_id):  # Menampilkan metadata.
    order=owned_order(order_id,moderator=True)  # Ownership.
    return jsonify(evidence=[{**serialize(e,"id","evidence_type","status","note","item_id","created_at"),"can_verify":g.user["role"]=="merchant" and e.status=="pending" and order.status!="disputed"} for e in rows(db.select(Evidence).where(Evidence.order_id==order.id).order_by(Evidence.created_at.desc()))])  # Daftar.

@bp.get("/marketplace/orders/<uuid:order_id>/evidence/<uuid:evidence_id>/url")  # Signed URL.
@auth()  # Pemeriksaan role.
def evidence_url(order_id,evidence_id):  # Memberikan akses sementara.
    order=owned_order(order_id,moderator=True)  # Ownership.
    e=get_or_404(Evidence,evidence_id)  # Bukti.
    require(e.order_id==order.id,"Evidence not found.",404)  # Hubungan.
    return jsonify(signed_url=signed_url(e.object_key))  # URL privat.

@bp.patch("/marketplace/orders/<uuid:order_id>/hide")  # Hide history.
@auth("buyer","merchant")  # Role pengguna.
def hide(order_id):  # Menyembunyikan hanya untuk pihak sendiri.
    order=owned_order(order_id,True)  # Lock.
    require(order.status in TERMINAL,"Only closed orders can be hidden.",409)  # Terminal.
    if g.user["role"]=="buyer":  # Buyer.
        order.buyer_hidden=True  # Hide.
    else:  # Merchant.
        order.merchant_hidden=True  # Hide.
    event(order,"ORDER_HIDDEN")  # Audit.
    db.session.commit()  # Commit.
    return jsonify(message="Order hidden.")  # Respons.

@bp.get("/marketplace/orders/<uuid:order_id>/events")  # History order.
@auth()  # Peserta atau moderator.
def events(order_id):  # Menampilkan event.
    order=owned_order(order_id,moderator=True)  # Ownership.
    return jsonify(events=[serialize(x,"id","action","created_at") for x in rows(db.select(OrderEvent).where(OrderEvent.order_id==order.id).order_by(OrderEvent.created_at.desc()))])  # List.

@bp.post("/marketplace/orders/<uuid:order_id>/dispute")  # Membuka sengketa.
@auth("buyer","merchant")  # Peserta.
def dispute(order_id):  # Menghentikan state machine normal.
    order=owned_order(order_id,True)  # Lock.
    require(order.status not in TERMINAL|{"pending","disputed","awaiting_payment"},"Dispute unavailable.",409)  # State.
    reason=string(body().get("reason"),"reason",10,2000)  # Kronologi.
    old=db.session.scalar(db.select(Dispute).where(Dispute.order_id==order.id))  # Sengketa sebelumnya.
    require(not old,"Dispute already exists.",409)  # Satu sengketa.
    d=Dispute(order_id=order.id,reason=reason,previous_status=order.status)  # Snapshot.
    db.session.add(d)  # Menyimpan.
    order.status="disputed"  # Mengunci alur.
    event(order,"ORDER_DISPUTED",[order.buyer_id,order.merchant_id])  # Audit.
    db.session.commit()  # Commit.
    return jsonify(dispute=serialize(d,"id","order_id","status","reason")),201  # Respons.

@bp.get("/marketplace/orders/disputes")  # Daftar dispute.
@auth("moderator")  # Moderator.
def disputes():  # Menampilkan sengketa.
    return jsonify(disputes=[{**serialize(d,"id","order_id","reason","status","resolution"),"allowed_resolutions":["resume","cancel_unallocated"] if d.status=="open" and not db.session.get(Order,d.order_id).allocated else ["resume"] if d.status=="open" else []} for d in rows(db.select(Dispute).order_by(Dispute.id))])  # Pilihan aman.

@bp.post("/marketplace/orders/<uuid:order_id>/resolve")  # Menyelesaikan dispute.
@auth("moderator")  # Moderator.
def resolve(order_id):  # Memutuskan status.
    order=owned_order(order_id,True,True)  # Lock.
    d=db.session.scalar(db.select(Dispute).where(Dispute.order_id==order.id).with_for_update())  # Lock sengketa.
    require(d and d.status=="open" and order.status=="disputed","Dispute unavailable.",409)  # State.
    data=body()  # Payload.
    decision=enum(data.get("resolution"),{"resume","cancel_unallocated"},"resolution")  # Allowlist.
    d.note=string(data.get("note"),"note",1,2000)  # Alasan keputusan.
    if decision=="cancel_unallocated":  # Pembatalan hanya sebelum stok keluar.
        require(not order.allocated,"Manual settlement required.",409)  # Hindari restock palsu.
        release(order)  # Release.
        order.status="cancelled"  # Status.
    else:  # Melanjutkan transaksi.
        order.status=d.previous_status  # Pulihkan status.
    d.status,d.resolution="resolved",decision  # Menutup sengketa.
    event(order,"DISPUTE_RESOLVED",[order.buyer_id,order.merchant_id])  # Audit.
    db.session.commit()  # Commit.
    return jsonify(order=order_data(order,"moderator"))  # Respons.

@bp.get("/marketplace/moderator/identities/<uuid:identity_id>/orders")  # Investigasi akun.
@auth("moderator")  # Moderator.
def identity_orders(identity_id):  # Menampilkan order terkait identitas.
    id=str(identity_id)  # Normalisasi UUID.
    return jsonify(orders=[order_data(x,"moderator") for x in rows(db.select(Order).where((Order.buyer_identity_id==id)|(Order.merchant_identity_id==id)).order_by(Order.created_at.desc()))])  # List.

@bp.get("/marketplace/orders/internal/<uuid:order_id>")  # Snapshot internal.
def internal_order(order_id):  # Menyediakan info untuk reputation/moderation.
    return jsonify(order=order_data(get_or_404(Order,order_id)))  # Snapshot aman.
