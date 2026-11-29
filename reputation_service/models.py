"""Model reputasi; referensi akun dan order lintas database."""
from common.core import db,new_id,utcnow  # ORM.

class Review(db.Model):  # Review lawan transaksi.
    __tablename__="reviews"  # Nama tabel.
    id=db.Column(db.String(36),primary_key=True,default=new_id)  # ID review.
    order_id=db.Column(db.String(36),nullable=False,index=True)  # Order.
    reviewer_id=db.Column(db.String(36),nullable=False)  # Pemberi.
    reviewer_name=db.Column(db.String(120),nullable=False)  # Snapshot nama.
    reviewed_account_id=db.Column(db.String(36),nullable=False,index=True)  # Target.
    reviewed_role=db.Column(db.String(20),nullable=False)  # Role target.
    rating=db.Column(db.Integer,nullable=False)  # Bintang.
    review=db.Column(db.Text,nullable=False)  # Isi.
    status=db.Column(db.String(20),default="visible",nullable=False)  # Visibilitas.
    created_at=db.Column(db.DateTime(timezone=True),default=utcnow,nullable=False)  # Timestamp.
    __table_args__=(db.UniqueConstraint("order_id","reviewer_id"),db.CheckConstraint("rating BETWEEN 1 AND 5"))  # Constraint.

class Summary(db.Model):  # Agregat rating untuk akun.
    __tablename__="rating_summaries"  # Nama tabel.
    id=db.Column(db.String(36),primary_key=True)  # ID akun.
    average_rating=db.Column(db.Float,default=0,nullable=False)  # Rata-rata.
    review_count=db.Column(db.Integer,default=0,nullable=False)  # Total review.
    version=db.Column(db.Integer,default=0,nullable=False)  # Versi sinkronisasi.
