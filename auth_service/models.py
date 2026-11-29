"""Model identitas, role, OTP, dan sesi; dimiliki Auth Service."""
from common.core import db, new_id, utcnow  # Mengimpor ORM dan utility.

class Identity(db.Model):  # Satu mahasiswa terverifikasi.
    __tablename__ = "identities"  # Nama tabel.
    id = db.Column(db.String(36),primary_key=True,default=new_id)  # Primary key.
    email = db.Column(db.String(254),unique=True,nullable=False)  # Email pribadi.
    student_email = db.Column(db.String(254),unique=True)  # Email akademik.
    full_name = db.Column(db.String(120),nullable=False)  # Nama lengkap.
    university = db.Column(db.String(10))  # Kode kampus.
    city = db.Column(db.String(100))  # Kota.
    status = db.Column(db.String(20),default="active",nullable=False)  # Status identitas.
    suspended_until = db.Column(db.DateTime(timezone=True))  # Batas suspend.

class Account(db.Model):  # Role dan kredensial terpisah.
    __tablename__ = "accounts"  # Nama tabel.
    id = db.Column(db.String(36),primary_key=True,default=new_id)  # ID akun.
    identity_id = db.Column(db.String(36),db.ForeignKey("identities.id"),nullable=False,index=True)  # FK identitas.
    role = db.Column(db.String(20),nullable=False)  # Nama role.
    password_hash = db.Column(db.String(512),nullable=False)  # Hash password.
    identity = db.relationship(Identity)  # Relasi ORM.
    __table_args__ = (db.UniqueConstraint("identity_id","role"),db.CheckConstraint("role IN ('buyer','merchant','moderator')"))  # Batas role.

class Challenge(db.Model):  # OTP registrasi dan reset.
    __tablename__ = "challenges"  # Nama tabel.
    id = db.Column(db.String(36),primary_key=True,default=new_id)  # ID challenge.
    email = db.Column(db.String(254),nullable=False,index=True)  # Email tujuan.
    student_email = db.Column(db.String(254))  # Email akademik.
    role = db.Column(db.String(20))  # Role reset.
    university = db.Column(db.String(10))  # Kampus.
    purpose = db.Column(db.String(20),nullable=False)  # Jenis OTP.
    personal_hash = db.Column(db.String(64),nullable=False)  # HMAC OTP pribadi.
    student_hash = db.Column(db.String(64))  # HMAC OTP kampus.
    expires_at = db.Column(db.DateTime(timezone=True),nullable=False)  # Deadline.
    attempts = db.Column(db.Integer,default=0,nullable=False)  # Percobaan.
    used = db.Column(db.Boolean,default=False,nullable=False)  # Status penggunaan.
    created_at = db.Column(db.DateTime(timezone=True),default=utcnow,nullable=False)  # Waktu dibuat.

class Session(db.Model):  # Sesi JWT dan refresh token.
    __tablename__ = "sessions"  # Nama tabel.
    id = db.Column(db.String(36),primary_key=True,default=new_id)  # ID sesi.
    account_id = db.Column(db.String(36),db.ForeignKey("accounts.id"),nullable=False,index=True)  # FK akun.
    refresh_hash = db.Column(db.String(64),unique=True,nullable=False)  # Hash refresh token.
    created_at = db.Column(db.DateTime(timezone=True),default=utcnow,nullable=False)  # Waktu login.
    last_seen = db.Column(db.DateTime(timezone=True),default=utcnow,nullable=False)  # Aktivitas terakhir.
    revoked = db.Column(db.Boolean,default=False,nullable=False)  # Revokasi.
    account = db.relationship(Account)  # Relasi akun.

class UsedRefresh(db.Model):  # Mendeteksi reuse token yang sudah dirotasi.
    __tablename__ = "used_refresh_tokens"  # Nama tabel.
    hash = db.Column(db.String(64),primary_key=True)  # Hash token lama.
    session_id = db.Column(db.String(36),db.ForeignKey("sessions.id"),nullable=False)  # Sesi terkait.

class ModerationCommand(db.Model):  # Mendeduplikasi sanksi lintas layanan.
    __tablename__ = "applied_moderation_commands"  # Nama tabel.
    id = db.Column(db.String(36),primary_key=True)  # ID command.
    result = db.Column(db.JSON,nullable=False)  # Hasil penerapan.
