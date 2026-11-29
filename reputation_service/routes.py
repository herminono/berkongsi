"""Endpoint review dan moderasi reputasi."""
from sqlalchemy.dialects.postgresql import insert  # Upsert PostgreSQL.
from flask import Blueprint,jsonify,g  # Flask.
from common.core import db,auth,body,require,integer,string,uid,get_or_404,rows,serialize,internal_call,emit,new_id  # Utilitas.
from common.outbox import Outbox  # Event sinkronisasi.
from reputation_service.models import Review,Summary  # Model.

bp=Blueprint("reputation",__name__)  # Blueprint.

def review_data(r,public=False):  # Serialisasi review.
    if public:  # Jangan memberi ID transaksi ke katalog.
        return serialize(r,"id","reviewer_name","rating","review","created_at")  # Field publik.
    return serialize(r,"id","order_id","reviewer_id","reviewer_name","reviewed_account_id","rating","review","status","created_at")  # Field privat.

def summary_data(id):  # Mengambil agregat.
    s=db.session.get(Summary,id)  # Query primary key.
    return serialize(s,"id","average_rating","review_count","version") if s else {"id":id,"average_rating":None,"review_count":0,"version":0}  # Default kosong.

def order_for(order_id):  # Memeriksa peserta order.
    order=internal_call("marketplace","GET",f"/marketplace/orders/internal/{uid(order_id)}")["order"]  # Snapshot transaksi.
    require(g.user["id"] in (order["buyer_id"],order["merchant_id"]),"Order not found.",404)  # Ownership.
    return order  # Mengembalikan order.

def recalculate(id,role):  # Menghitung ulang rating di bawah lock.
    db.session.execute(insert(Summary).values(id=id,average_rating=0,review_count=0,version=0).on_conflict_do_nothing(index_elements=["id"]))  # Membuat row jika belum ada.
    s=db.session.scalar(db.select(Summary).where(Summary.id==id).with_for_update())  # Lock agregat.
    average,count=db.session.execute(db.select(db.func.avg(Review.rating),db.func.count(Review.id)).where(Review.reviewed_account_id==id,Review.status=="visible")).one()  # Menghitung agregat.
    s.average_rating,s.review_count,s.version=round(float(average or 0),2),count,s.version+1  # Menyimpan.
    if role=="merchant":  # Menyinkronkan rating katalog.
        db.session.add(Outbox(id=new_id(),kind="rating",payload={"account_id":id,"average_rating":s.average_rating,"review_count":count,"version":s.version}))  # Event durable.

@bp.post("/reputation/orders/<uuid:order_id>/reviews")  # Memberikan review.
@auth("buyer","merchant")  # Peserta.
def add_review(order_id):  # Memvalidasi transaksi.
    order=order_for(order_id)  # Ownership.
    require(order["status"]=="completed" and order["buyer_identity_id"]!=order["merchant_identity_id"],"Review unavailable.",409)  # Transaksi selesai dan bukan diri sendiri.
    data=body()  # Payload.
    buyer=g.user["role"]=="buyer"  # Penentu target.
    target=order["merchant_id" if buyer else "buyer_id"]  # Target server-side.
    r=Review(order_id=str(order_id),reviewer_id=g.user["id"],reviewer_name=g.user["full_name"],reviewed_account_id=target,reviewed_role="merchant" if buyer else "buyer",rating=integer(data.get("rating"),"rating",1,5),review=string(data.get("review"),"review",1,500))  # Membuat review.
    db.session.add(r)  # Menambahkan.
    db.session.flush()  # Constraint unik.
    recalculate(target,r.reviewed_role)  # Hitung agregat.
    emit("REVIEW_CREATED",r.id,[target])  # Audit dan notifikasi.
    db.session.commit()  # Commit.
    return jsonify(review=review_data(r)),201  # Response.

@bp.get("/reputation/orders/<uuid:order_id>/reviews")  # Review order.
@auth("buyer","merchant")  # Peserta.
def order_reviews(order_id):  # Menampilkan review terkait.
    order_for(order_id)  # Ownership.
    return jsonify(reviews=[review_data(x) for x in rows(db.select(Review).where(Review.order_id==str(order_id),Review.status=="visible").order_by(Review.id))])  # List.

@bp.get("/reputation/merchants/<uuid:merchant_id>/reviews")  # Review toko publik.
def merchant_reviews(merchant_id):  # Mengambil rating toko.
    return jsonify(reviews=[review_data(x,True) for x in rows(db.select(Review).where(Review.reviewed_account_id==str(merchant_id),Review.reviewed_role=="merchant",Review.status=="visible").order_by(Review.created_at.desc()))],summary=summary_data(str(merchant_id)))  # List.

@bp.get("/reputation/me/reviews")  # Review saya.
@auth("buyer","merchant")  # Role pengguna.
def my_reviews():  # Menampilkan review diterima.
    return jsonify(reviews=[review_data(x) for x in rows(db.select(Review).where(Review.reviewed_account_id==g.user["id"],Review.status=="visible").order_by(Review.created_at.desc()))])  # List.

@bp.get("/reputation/me/summary")  # Agregat pribadi.
@auth("buyer","merchant")  # Role pengguna.
def my_summary():  # Membaca agregat.
    return jsonify(summary=summary_data(g.user["id"]))  # Response.

@bp.get("/reputation/orders/<uuid:order_id>/counterparty-rating")  # Rating lawan transaksi.
@auth("buyer","merchant")  # Peserta.
def counterparty(order_id):  # Menentukan target.
    order=order_for(order_id)  # Ownership.
    return jsonify(summary=summary_data(order["merchant_id" if g.user["role"]=="buyer" else "buyer_id"]))  # Agregat.

@bp.get("/reputation/moderator/accounts/<uuid:account_id>/reviews")  # Review investigasi.
@auth("moderator")  # Moderator.
def account_reviews(account_id):  # Semua review akun.
    return jsonify(reviews=[review_data(x) for x in rows(db.select(Review).where(Review.reviewed_account_id==str(account_id)).order_by(Review.created_at.desc()))])  # List.

@bp.post("/reputation/moderator/reviews/<uuid:review_id>/moderate")  # Moderasi review.
@auth("moderator")  # Moderator.
def moderate(review_id):  # Mengubah visibilitas.
    r=get_or_404(Review,review_id,True)  # Lock review.
    data=body()  # Payload.
    require(data.get("action") in ("hide","restore"),"Invalid action.")  # Allowlist.
    reason=string(data.get("reason"),"reason",1,1000)  # Alasan.
    r.status="hidden" if data["action"]=="hide" else "visible"  # Status.
    recalculate(r.reviewed_account_id,r.reviewed_role)  # Recalculate.
    emit("REVIEW_MODERATED",r.id)  # Audit.
    db.session.commit()  # Commit.
    return jsonify(review=review_data(r),reason=reason)  # Response.

@bp.post("/reputation/internal/summaries")  # Agregat untuk moderation.
def summaries():  # Mengambil beberapa rating.
    ids=body().get("account_ids")  # Daftar akun.
    require(isinstance(ids,list) and len(ids)<=100,"Invalid account list.")  # Batas.
    return jsonify(summaries={uid(id):summary_data(uid(id)) for id in ids})  # Response.
