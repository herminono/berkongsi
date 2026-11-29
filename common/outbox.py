"""Transactional outbox: event dikirim ulang secara idempotent oleh worker."""
from common.core import db, utcnow, internal_call  # Memakai utilitas database dan HTTP.
from datetime import timedelta  # Menentukan jadwal retry.

class Outbox(db.Model):  # Menyimpan event yang menunggu dikirim.
    __tablename__ = "outbox"  # Menentukan nama tabel.
    id = db.Column(db.String(36), primary_key=True)  # ID event unik lintas service.
    kind = db.Column(db.String(20), nullable=False)  # Memisahkan audit dan notifikasi.
    payload = db.Column(db.JSON, nullable=False)  # Menyimpan data event.
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)  # Waktu pencatatan.
    next_attempt = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)  # Waktu retry.
    attempts = db.Column(db.Integer, default=0, nullable=False)  # Jumlah percobaan.
    delivered_at = db.Column(db.DateTime(timezone=True))  # Waktu pengiriman berhasil.

def deliver_one():  # Mengirim satu event yang siap.
    event = db.session.scalar(db.select(Outbox).where(Outbox.delivered_at.is_(None), Outbox.next_attempt <= utcnow()).order_by(Outbox.created_at).with_for_update(skip_locked=True).limit(1))  # Mengunci event.
    if event is None:  # Menangani antrean kosong.
        db.session.rollback()  # Melepas transaksi.
        return False  # Menandai tidak ada pekerjaan.
    try:  # Mengirim event ke service pemiliknya.
        target, path = ("moderation","/moderation/internal/audit-events") if event.kind == "audit" else ("notifications","/notifications/internal/events")  # Menentukan tujuan.
        if event.kind == "rating":  # Mengirim cache rating versi terbaru.
            internal_call("marketplace","PUT",f"/marketplace/internal/ratings/{event.payload['account_id']}",event.payload)  # Sinkronisasi rating.
        else:  # Event biasa.
            internal_call(target,"POST",path,{"event_id":event.id,**event.payload})  # Mengirim identifier deduplikasi.
        event.delivered_at = utcnow()  # Menandai telah diterima.
    except Exception:  # Menangani kegagalan jaringan.
        event.attempts += 1  # Menambah percobaan.
        event.next_attempt = utcnow() + timedelta(seconds=min(300,2**min(event.attempts,8)))  # Backoff.
    db.session.commit()  # Menyimpan status pengiriman.
    return True  # Menandai event diproses.
