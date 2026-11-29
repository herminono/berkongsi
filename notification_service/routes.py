"""API notifikasi dan delivery internal."""
from flask import Blueprint,jsonify,g  # Flask.
from sqlalchemy.dialects.postgresql import insert  # Deduplikasi.
from common.core import db,auth,body,require,string,enum,uid,get_or_404,rows,serialize  # Utilitas.
from notification_service.models import Notification  # Model.
from notification_service.logic import send_email  # SMTP.

bp=Blueprint("notifications",__name__)  # Blueprint.

@bp.post("/notifications/internal/otp")  # OTP internal.
def otp():  # Mengirim OTP tanpa menyimpan plaintext.
    data=body()  # Payload terpercaya.
    email=string(data.get("email"),"email",3,254)  # Alamat.
    code=string(data.get("otp"),"otp",6,6)  # Kode.
    require(code.isdigit(),"Invalid OTP.")  # Memeriksa digit.
    purpose=enum(data.get("purpose"),{"register","reset"},"purpose")  # Purpose.
    try:  # SMTP.
        send_email(email,"Berkongsi verification code",f"Your {purpose} code is {code}. Valid for 10 minutes. Do not share this code.")  # Email OTP.
    except Exception as e:  # Menangkap kegagalan SMTP.
        print("========== SMTP ERROR ==========", flush=True)
        print("ERROR TYPE:", type(e).__name__, flush=True)
        print("ERROR CODE:", getattr(e, "smtp_code", None), flush=True)
        print("ERROR DETAIL:", str(e), flush=True)
        print("================================", flush=True)
        require(False, "Email delivery unavailable.", 503)
    return jsonify(message="OTP sent.")  # Tidak mengembalikan OTP.

@bp.post("/notifications/internal/events")  # Event durable.
def ingest():  # Deduplikasi notifikasi.
    data=body()  # Payload.
    db.session.execute(insert(Notification).values(id=uid(data.get("event_id")),account_id=uid(data.get("account_id")),title=string(data.get("title"),"title",1,100),message=string(data.get("message"),"message",1,2000),resource_id=data.get("resource_id")).on_conflict_do_nothing(index_elements=["id"]))  # Menyimpan event.
    db.session.commit()  # Commit.
    return jsonify(message="Notification accepted."),202  # Accepted.

@bp.get("/notifications/internal/events/<uuid:event_id>/delivery")  # Delivery status.
def delivery(event_id):  # Melihat status internal.
    n=get_or_404(Notification,event_id)  # Notifikasi.
    return jsonify(status=n.email_status,attempts=n.attempts)  # Status SMTP.

@bp.get("/notifications")  # Daftar notifikasi.
@auth()  # Pengguna login.
def list_notifications():  # Mengambil notifikasi sendiri.
    return jsonify(notifications=[serialize(n,"id","title","message","is_read","created_at","resource_id") for n in rows(db.select(Notification).where(Notification.account_id==g.user["id"],Notification.hidden.is_(False)).order_by(Notification.created_at.desc()))])  # List.

@bp.get("/notifications/unread-count")  # Jumlah belum dibaca.
@auth()  # Pengguna login.
def unread():  # Menghitung.
    return jsonify(unread_count=db.session.scalar(db.select(db.func.count(Notification.id)).where(Notification.account_id==g.user["id"],Notification.hidden.is_(False),Notification.is_read.is_(False))))  # Count.

@bp.patch("/notifications/<uuid:id>/read")  # Mark read.
@auth()  # Pengguna login.
def read(id):  # Mengubah notifikasi sendiri.
    n=get_or_404(Notification,id,True)  # Lock.
    require(n.account_id==g.user["id"],"Notification not found.",404)  # Ownership.
    n.is_read=True  # Dibaca.
    db.session.commit()  # Commit.
    return jsonify(message="Read.")  # Respons.

@bp.post("/notifications/read-all")  # Mark all.
@auth()  # Pengguna login.
def read_all():  # Mengubah semua notifikasi sendiri.
    db.session.execute(db.update(Notification).where(Notification.account_id==g.user["id"]).values(is_read=True))  # Update terikat.
    db.session.commit()  # Commit.
    return jsonify(message="Read.")  # Respons.

@bp.patch("/notifications/<uuid:id>/hide")  # Hide.
@auth()  # Pengguna login.
def hide(id):  # Menyembunyikan notifikasi.
    n=get_or_404(Notification,id,True)  # Lock.
    require(n.account_id==g.user["id"],"Notification not found.",404)  # Ownership.
    n.hidden=True  # Hide.
    db.session.commit()  # Commit.
    return jsonify(message="Hidden.")  # Respons.
