"""Model laporan, investigasi dan audit."""
from common.core import db,new_id,utcnow  # ORM.

class Report(db.Model):  # Laporan pengguna.
    __tablename__="reports"  # Nama tabel.
    id=db.Column(db.String(36),primary_key=True,default=new_id)  # ID.
    reporter_id=db.Column(db.String(36),nullable=False,index=True)  # Pelapor.
    reported_account_id=db.Column(db.String(36),nullable=False,index=True)  # Target.
    reported_identity_id=db.Column(db.String(36),nullable=False)  # Identitas target.
    order_id=db.Column(db.String(36))  # Order terkait.
    chronology=db.Column(db.Text,nullable=False)  # Kronologi.
    status=db.Column(db.String(20),default="draft",nullable=False)  # Status.
    sanction_type=db.Column(db.String(20))  # Sanksi.
    created_at=db.Column(db.DateTime(timezone=True),default=utcnow,nullable=False)  # Waktu.
    evidence=db.relationship("ReportEvidence",lazy="selectin")  # Bukti.

class ReportEvidence(db.Model):  # Bukti privat laporan.
    __tablename__="report_evidence"  # Nama tabel.
    id=db.Column(db.String(36),primary_key=True,default=new_id)  # ID.
    report_id=db.Column(db.String(36),db.ForeignKey("reports.id"),nullable=False,index=True)  # FK.
    object_key=db.Column(db.String(200),nullable=False)  # S3 key.
    created_at=db.Column(db.DateTime(timezone=True),default=utcnow,nullable=False)  # Waktu.

class Timeline(db.Model):  # Catatan investigasi.
    __tablename__="report_timeline"  # Nama tabel.
    id=db.Column(db.String(36),primary_key=True,default=new_id)  # ID.
    report_id=db.Column(db.String(36),db.ForeignKey("reports.id"),nullable=False,index=True)  # FK.
    action=db.Column(db.String(40),nullable=False)  # Aksi.
    note=db.Column(db.Text,nullable=False)  # Alasan.
    created_at=db.Column(db.DateTime(timezone=True),default=utcnow,nullable=False)  # Waktu.

class Command(db.Model):  # Perintah sanksi durable.
    __tablename__="moderation_commands"  # Nama tabel.
    id=db.Column(db.String(36),primary_key=True,default=new_id)  # ID command.
    report_id=db.Column(db.String(36),db.ForeignKey("reports.id"),nullable=False,index=True)  # FK laporan.
    payload=db.Column(db.JSON,nullable=False)  # Parameter sanksi.
    status=db.Column(db.String(20),default="pending",nullable=False)  # Status penerapan.
    created_at=db.Column(db.DateTime(timezone=True),default=utcnow,nullable=False)  # Waktu.

class Audit(db.Model):  # Audit append-only secara aplikasi.
    __tablename__="audit_logs"  # Nama tabel.
    id=db.Column(db.String(36),primary_key=True)  # ID event.
    actor_id=db.Column(db.String(36))  # Aktor akun.
    actor_name=db.Column(db.String(120),nullable=False)  # Nama.
    actor_role=db.Column(db.String(20),nullable=False)  # Role.
    action=db.Column(db.String(80),nullable=False)  # Tindakan.
    resource_id=db.Column(db.String(36))  # Resource.
    created_at=db.Column(db.DateTime(timezone=True),default=utcnow,nullable=False)  # Waktu penerimaan.
