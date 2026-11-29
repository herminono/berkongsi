"""Model notifikasi dalam aplikasi dan antrean email."""
from common.core import db,utcnow  # ORM.

class Notification(db.Model):  # Notifikasi per akun.
    __tablename__="notifications"  # Nama tabel.
    id=db.Column(db.String(36),primary_key=True)  # ID event deduplikasi.
    account_id=db.Column(db.String(36),nullable=False,index=True)  # Penerima.
    title=db.Column(db.String(100),nullable=False)  # Judul.
    message=db.Column(db.Text,nullable=False)  # Pesan.
    resource_id=db.Column(db.String(36))  # Referensi.
    is_read=db.Column(db.Boolean,default=False,nullable=False)  # Status baca.
    hidden=db.Column(db.Boolean,default=False,nullable=False)  # Status hide.
    created_at=db.Column(db.DateTime(timezone=True),default=utcnow,nullable=False)  # Waktu.
    email_status=db.Column(db.String(20),default="pending",nullable=False)  # Delivery.
    attempts=db.Column(db.Integer,default=0,nullable=False)  # Percobaan.
    next_attempt=db.Column(db.DateTime(timezone=True),default=utcnow,nullable=False)  # Waktu retry.
