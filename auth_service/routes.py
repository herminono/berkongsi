"""Endpoint autentikasi dan komunikasi internal."""
import hmac  # Membandingkan OTP.
from datetime import timedelta  # Mengatur masa berlaku.
from flask import Blueprint, jsonify, g  # Komponen Flask.
from werkzeug.security import generate_password_hash, check_password_hash  # Hash password.
from common.core import db, body, require, enum, string, uid, new_id, get_or_404, rows, utcnow, auth, bearer, limiter, internal_call, emit  # Utilitas.
from auth_service.models import Identity, Account, Challenge, Session, UsedRefresh, ModerationCommand  # Model.
from auth_service.logic import UNIVERSITIES,email_value,campus,password_value,digest,otp_hash,otp_code,user_dict,active,account_for,tokens,session_valid,introspect,revoke_identity,DUMMY_HASH  # Logika autentikasi.

bp = Blueprint("auth",__name__)  # Blueprint Auth.

def role_value(value, moderator=False):  # Membatasi role.
    return enum(value,{"buyer","merchant","moderator"} if moderator else {"buyer","merchant"},"role")  # Memilih role.

def send_code(email, code, purpose):  # Meminta Notification Service mengirim OTP SMTP.
    internal_call("notifications","POST","/notifications/internal/otp",{"email":email,"otp":code,"purpose":purpose})  # Tidak mengirim OTP ke browser.

def create_challenge(email, purpose, student=None, university=None, role=None):  # Membuat challenge.
    recent = db.session.scalar(db.select(Challenge).where(Challenge.email==email,Challenge.purpose==purpose,Challenge.created_at>utcnow()-timedelta(seconds=60)).limit(1))  # Membatasi resend.
    require(not recent,"Please wait before requesting another code.",429)  # Menolak spam.
    db.session.execute(db.update(Challenge).where(Challenge.email==email,Challenge.purpose==purpose,Challenge.used.is_(False)).values(used=True))  # Membatalkan OTP lama.
    id = new_id()  # ID challenge.
    personal, academic = otp_code(), otp_code() if student else None  # Membuat kode.
    row = Challenge(id=id,email=email,student_email=student,university=university,role=role,purpose=purpose,personal_hash=otp_hash(id,personal,"personal"),student_hash=otp_hash(id,academic,"student") if academic else None,expires_at=utcnow()+timedelta(minutes=10))  # Menyimpan HMAC.
    db.session.add(row)  # Menambahkan challenge.
    db.session.commit()  # Menyimpan sebelum email.
    send_code(email,personal,purpose)  # Mengirim OTP pribadi.
    if student:  # Menangani registrasi kampus.
        send_code(student,academic,purpose)  # Mengirim OTP akademik.
    return id  # Mengembalikan ID saja.

def confirm_challenge(row, personal, student=None):  # Memverifikasi OTP.
    require(row and not row.used and row.expires_at>utcnow() and row.attempts<5,"Invalid or expired verification code.",400)  # Memeriksa status.
    row.attempts += 1  # Menghitung percobaan.
    ok = isinstance(personal,str) and hmac.compare_digest(row.personal_hash,otp_hash(row.id,personal,"personal"))  # Memeriksa OTP pribadi.
    if row.student_hash:  # Mewajibkan OTP akademik ketika registrasi.
        ok = ok and isinstance(student,str) and hmac.compare_digest(row.student_hash,otp_hash(row.id,student,"student"))  # Memeriksa OTP kampus.
    if not ok:  # Menangani kode salah.
        db.session.commit()  # Menyimpan percobaan gagal.
        require(False,"Invalid or expired verification code.")  # Mengembalikan error.
    row.used = True  # Menandai kode sekali pakai.

@bp.get("/auth/universities")  # Daftar kampus.
def universities():  # Menampilkan kampus.
    return jsonify(universities=[{"id":k,"code":k,"name":v} for k,v in UNIVERSITIES.items()])  # Mengirim daftar.

@bp.post("/auth/otp/request")  # Meminta OTP registrasi.
@limiter.limit("5 per minute")  # Membatasi spam.
def otp_request():  # Memproses email.
    data = body()  # Membaca JSON.
    email, student = email_value(data.get("personal_email")), email_value(data.get("student_email"))  # Memvalidasi alamat.
    require(email!=student,"Use a separate personal email.")  # Memisahkan email.
    university = campus(student)  # Memeriksa domain.
    require(not db.session.scalar(db.select(Identity).where((Identity.email==email)|(Identity.student_email==student))),"Identity already registered. Sign in to add another role.",409)  # Menghindari identitas ganda.
    return jsonify(challenge_id=create_challenge(email,"register",student,university),message="Verification codes requested.")  # Mengirim challenge.

@bp.post("/auth/register")  # Menyelesaikan registrasi.
@limiter.limit("10 per minute")  # Membatasi percobaan.
def register():  # Membuat identitas dan akun.
    data = body()  # Membaca payload.
    role = role_value(data.get("role"))  # Menolak moderator.
    password = password_value(data.get("password"))  # Memvalidasi password.
    name, city = string(data.get("full_name"),"full_name",2,120),string(data.get("city"),"city",1,100)  # Memvalidasi profil.
    row = get_or_404(Challenge,data.get("challenge_id"),True)  # Mengunci OTP.
    require(row.purpose=="register","Invalid challenge.")  # Memeriksa purpose.
    confirm_challenge(row,data.get("personal_otp"),data.get("student_otp"))  # Memvalidasi OTP.
    identity = Identity(email=row.email,student_email=row.student_email,university=row.university,full_name=name,city=city)  # Membuat identitas.
    db.session.add(identity)  # Menyimpan identitas.
    db.session.flush()  # Mengambil ID.
    account = Account(identity_id=identity.id,role=role,password_hash=generate_password_hash(password))  # Membuat akun.
    db.session.add(account)  # Menyimpan akun.
    db.session.flush()  # Mengambil ID akun.
    g.user = user_dict(account)  # Menetapkan aktor audit.
    emit("ACCOUNT_REGISTERED",account.id)  # Mencatat aktivitas.
    db.session.commit()  # Commit atomik.
    return jsonify(user=user_dict(account)),201  # Mengirim profil.

@bp.post("/auth/login")  # Login email pribadi.
@limiter.limit("10 per minute")  # Membatasi brute force.
def login():  # Memverifikasi kredensial.
    data = body()  # Membaca payload.
    account = account_for(email_value(data.get("email")),role_value(data.get("role"),True))  # Mencari role.
    password = data.get("password")  # Mengambil password.
    require(isinstance(password,str) and len(password)<=128,"Invalid credentials.",401)  # Membatasi input.
    valid = check_password_hash(account.password_hash if account else DUMMY_HASH,password)  # Memeriksa hash.
    require(account and valid and active(account.identity),"Invalid credentials or inactive account.",401)  # Memeriksa status.
    session = Session(id=new_id(),account_id=account.id,account=account,refresh_hash=digest(new_id()))  # Membuat sesi.
    db.session.add(session)  # Menyimpan sesi.
    result = tokens(session)  # Membuat token.
    g.user = user_dict(account)  # Menetapkan aktor.
    emit("LOGIN",account.id)  # Mencatat aktivitas.
    db.session.commit()  # Menyimpan sesi.
    return jsonify(result)  # Mengembalikan token.

@bp.post("/auth/refresh")  # Rotasi refresh token.
@limiter.limit("60 per minute")  # Membatasi request.
def refresh():  # Memperbarui token.
    value = digest(string(body().get("refresh_token"),"refresh token",1,256))  # Hash token.
    session = db.session.scalar(db.select(Session).where(Session.refresh_hash==value).with_for_update())  # Mengunci sesi.
    if not session:  # Memeriksa token lama.
        used = db.session.get(UsedRefresh,value)  # Menemukan replay.
        if used:  # Menangani reuse.
            original = get_or_404(Session,used.session_id,True)  # Mengunci sesi.
            original.revoked = True  # Mencabut sesi.
            db.session.commit()  # Menyimpan revokasi.
        require(False,"Invalid refresh token.",401)  # Menolak token.
    require(session_valid(session),"Session inactive.",401)  # Memeriksa expiry.
    db.session.add(UsedRefresh(hash=value,session_id=session.id))  # Mencatat token lama.
    session.last_seen = utcnow()  # Memperbarui aktivitas.
    result = tokens(session)  # Merotasi token.
    db.session.commit()  # Commit atomik.
    return jsonify(result)  # Mengembalikan pasangan baru.

@bp.post("/auth/logout")  # Revokasi sesi.
def logout():  # Mencabut sesi melalui refresh token.
    value = digest(string(body().get("refresh_token"),"refresh token",1,256))  # Hash token.
    session = db.session.scalar(db.select(Session).where(Session.refresh_hash==value).with_for_update())  # Mengambil sesi.
    if not session:  # Mengizinkan token lama untuk logout.
        used = db.session.get(UsedRefresh,value)  # Mencari token terpakai.
        session = db.session.get(Session,used.session_id) if used else None  # Mengambil sesi lama.
    if session:  # Jika sesi dikenal.
        session.revoked = True  # Mencabut sesi.
        g.user = user_dict(session.account)  # Menetapkan aktor.
        emit("LOGOUT",session.account_id)  # Audit.
        db.session.commit()  # Menyimpan revokasi.
    return jsonify(message="Logged out.")  # Respons generik.

@bp.get("/auth/me")  # Profil akun.
@auth()  # Memerlukan sesi aktif.
def me():  # Mengambil profil.
    return jsonify(user=g.user)  # Mengirim user.

@bp.post("/auth/roles")  # Menambah role kedua.
@auth("buyer","merchant")  # Hanya mahasiswa.
def add_role():  # Membuat role tambahan tanpa OTP lagi.
    data = body()  # Membaca payload.
    account = get_or_404(Account,g.user["id"])  # Mengambil akun asal.
    require(check_password_hash(account.password_hash,password_value(data.get("current_password"))),"Invalid password.",401)  # Meminta autentikasi ulang.
    role = role_value(data.get("role"))  # Membatasi role.
    require(role!=account.role,"Role already exists.",409)  # Menolak role sama.
    other = Account(identity_id=account.identity_id,role=role,password_hash=generate_password_hash(password_value(data.get("password"))))  # Membuat akun terpisah.
    db.session.add(other)  # Menambahkan akun.
    db.session.flush()  # Mengambil ID.
    emit("ROLE_ADDED",other.id)  # Audit.
    db.session.commit()  # Commit.
    return jsonify(user=user_dict(other)),201  # Menampilkan profil.

@bp.post("/auth/change-password")  # Mengubah password aktif.
@auth()  # Memerlukan JWT.
def change_password():  # Memvalidasi password lama.
    data = body()  # Membaca payload.
    account = get_or_404(Account,g.user["id"],True)  # Lock akun.
    require(check_password_hash(account.password_hash,password_value(data.get("current_password"))),"Invalid password.",401)  # Memeriksa password.
    account.password_hash = generate_password_hash(password_value(data.get("new_password")))  # Mengganti hash.
    db.session.execute(db.update(Session).where(Session.account_id==account.id).values(revoked=True))  # Mencabut semua sesi role.
    emit("PASSWORD_CHANGED",account.id)  # Audit.
    db.session.commit()  # Menyimpan.
    return jsonify(message="Password updated. Sign in again.")  # Respons.

@bp.post("/auth/forgot-password")  # Permintaan reset.
@limiter.limit("5 per minute")  # Membatasi spam.
def forgot():  # Mengirim OTP jika akun ada.
    data = body()  # Membaca payload.
    email,role = email_value(data.get("email")),role_value(data.get("role"))  # Validasi.
    account = account_for(email,role)  # Mencari akun.
    if account and active(account.identity):  # Memeriksa akun eligible.
        try:  # Menyamakan bentuk respons publik.
            create_challenge(email,"reset",role=role)  # Mengirim OTP.
        except Exception:  # Menangani kegagalan delivery.
            db.session.rollback()  # Mengakhiri transaksi.
    return jsonify(message="If eligible, a verification code will be sent.")  # Mencegah enumeration langsung.

@bp.post("/auth/reset-password")  # Reset password melalui OTP.
@limiter.limit("10 per minute")  # Membatasi brute force.
def reset():  # Memperbarui kredensial.
    data = body()  # Membaca payload.
    email,role = email_value(data.get("email")),role_value(data.get("role"))  # Validasi akun.
    password = password_value(data.get("new_password"))  # Memeriksa password baru.
    row = db.session.scalar(db.select(Challenge).where(Challenge.email==email,Challenge.role==role,Challenge.purpose=="reset",Challenge.used.is_(False)).order_by(Challenge.created_at.desc()).limit(1).with_for_update())  # Mengambil OTP terakhir.
    confirm_challenge(row,data.get("otp"))  # Memeriksa OTP.
    account = account_for(email,role)  # Mengambil akun.
    require(account and active(account.identity),"Invalid account.",401)  # Memeriksa status.
    account.password_hash = generate_password_hash(password)  # Mengganti hash.
    db.session.execute(db.update(Session).where(Session.account_id==account.id).values(revoked=True))  # Mencabut sesi role.
    g.user = user_dict(account)  # Aktor audit.
    emit("PASSWORD_RESET",account.id)  # Mencatat aktivitas.
    db.session.commit()  # Commit.
    return jsonify(message="Password reset.")  # Respons sukses.

@bp.get("/auth/internal/introspect")  # Endpoint internal JWT.
def internal_introspect():  # Memeriksa sesi.
    return jsonify(user=introspect(bearer()))  # Mengembalikan claims terkini.

@bp.get("/auth/internal/accounts/<uuid:account_id>")  # Profil internal.
def internal_account(account_id):  # Mengambil akun.
    return jsonify(user=user_dict(get_or_404(Account,account_id)))  # Menyediakan profil antarservice.

@bp.get("/auth/internal/moderation/accounts")  # Daftar akun internal.
def internal_accounts():  # Menampilkan akun untuk moderator.
    counts=dict(db.session.execute(db.select(Account.role,db.func.count(Account.id)).group_by(Account.role)).all())  # Hitung akun.
    banned=db.session.scalar(db.select(db.func.count(Identity.id)).where(Identity.status=="banned"))  # Hitung identitas ban.
    return jsonify(accounts=[user_dict(a) for a in rows(db.select(Account).where(Account.role!="moderator").order_by(Account.id))],buyer_count=counts.get("buyer",0),merchant_count=counts.get("merchant",0),banned_identities=banned)  # Pagination dan statistik.

@bp.put("/auth/internal/moderation/commands/<uuid:command_id>")  # Menerapkan command sanksi.
def command(command_id):  # Menjalankan sanksi identitas.
    data = body()  # Membaca payload.
    account = get_or_404(Account,data.get("account_id"))  # Mengambil target.
    require(account.role!="moderator","Forbidden.",403)  # Melindungi moderator.
    identity = get_or_404(Identity,account.identity_id,True)  # Mengunci identitas.
    existing = db.session.get(ModerationCommand,str(command_id))  # Memeriksa replay.
    if existing:  # Command telah diterapkan.
        return jsonify(existing.result)  # Mengembalikan hasil sebelumnya.
    action = enum(data.get("action"),{"suspend","ban","restore"},"action")  # Memvalidasi aksi.
    require(identity.status!="banned","Permanent ban cannot be restored.",409)  # Menjaga ban permanen.
    if action=="suspend":  # Suspend sementara.
        from common.core import integer  # Import validator.
        identity.status, identity.suspended_until = "suspended",utcnow()+timedelta(hours=integer(data.get("duration_hours"),"duration_hours",1,8760))  # Mengatur deadline.
    elif action=="ban":  # Ban permanen.
        identity.status, identity.suspended_until = "banned",None  # Mengatur status.
    else:  # Restore.
        require(identity.status=="suspended","Not suspended.",409)  # Memeriksa status.
        identity.status, identity.suspended_until = "active",None  # Mengaktifkan identitas.
    revoke_identity(identity.id)  # Mencabut sesi semua role.
    result = {"status":"applied","identity_id":identity.id,"account_status":identity.status}  # Membuat hasil.
    db.session.add(ModerationCommand(id=str(command_id),result=result))  # Mencatat deduplikasi.
    db.session.commit()  # Commit atomik.
    return jsonify(result)  # Mengembalikan hasil.
