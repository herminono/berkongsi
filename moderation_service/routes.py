"""Laporan, investigasi, sanksi identitas dan audit."""
from flask import Blueprint,jsonify,request,g  # Flask.
from sqlalchemy.dialects.postgresql import insert  # Upsert idempotent.
from common.core import db,body,auth,require,enum,integer,string,uid,get_or_404,rows,serialize,internal_call,emit,limit_page  # Utilitas.
from common.storage import upload_image,signed_url  # Object storage.
from moderation_service.models import Report,ReportEvidence,Timeline,Command,Audit  # Model.

bp=Blueprint("moderation",__name__)  # Blueprint.

def report_data(r,moderator=False):  # Serialisasi laporan.
    result=serialize(r,"id","reported_account_id","order_id","chronology","status","sanction_type","created_at")  # Data laporan.
    result["evidence"]=[serialize(e,"id","created_at") for e in r.evidence]  # Metadata bukti.
    if moderator:  # Kemampuan moderator.
        result["allowed_actions"]={"open":["begin"],"investigating":["note","dismiss","sanction"],"sanctioned":["restore"] if r.sanction_type=="suspend" else []}.get(r.status,[])  # State mapping.
    return result  # Response.

def owned_report(id,lock=False):  # Memeriksa akses.
    r=get_or_404(Report,id,lock)  # Mengambil laporan.
    require(r.reporter_id==g.user["id"] or g.user["role"]=="moderator","Report not found.",404)  # Ownership.
    return r  # Laporan.

def add_timeline(r,action,note):  # Menulis timeline.
    db.session.add(Timeline(report_id=r.id,action=action,note=note))  # Simpan catatan.
    emit(action,r.id)  # Audit.

@bp.post("/moderation/reports")  # Buat laporan.
@auth("buyer","merchant")  # Pengguna.
def create_report():  # Memvalidasi target.
    data=body()  # Payload.
    target=internal_call("auth","GET",f"/auth/internal/accounts/{uid(data.get('reported_account_id'))}")["user"]  # Memeriksa akun.
    require(target["identity_id"]!=g.user["identity_id"] and target["role"]!="moderator","Invalid report target.",403)  # Larangan self.
    order_id=data.get("order_id")  # Order opsional.
    if order_id:  # Validasi relasi order.
        order_id=uid(order_id)  # UUID.
        order=internal_call("marketplace","GET",f"/marketplace/orders/internal/{order_id}")["order"]  # Snapshot.
        require({target["id"],g.user["id"]}=={order["buyer_id"],order["merchant_id"]},"Invalid order association.",403)  # Peserta.
    r=Report(reporter_id=g.user["id"],reported_account_id=target["id"],reported_identity_id=target["identity_id"],order_id=order_id,chronology=string(data.get("chronology"),"chronology",20,2000))  # Draft.
    db.session.add(r)  # Simpan.
    db.session.flush()  # ID.
    add_timeline(r,"REPORT_CREATED","Awaiting evidence.")  # Audit.
    db.session.commit()  # Commit.
    return jsonify(report=report_data(r)),201  # Respons.

@bp.get("/moderation/reports/mine")  # Daftar laporan sendiri.
@auth("buyer","merchant")  # Pengguna.
def mine():  # Mengambil laporan.
    return jsonify(reports=[report_data(r) for r in rows(db.select(Report).where(Report.reporter_id==g.user["id"]).order_by(Report.created_at.desc()))])  # List.

@bp.get("/moderation/reports/<uuid:report_id>")  # Detail.
@auth()  # Akun aktif.
def detail(report_id):  # Ownership.
    return jsonify(report=report_data(owned_report(report_id),g.user["role"]=="moderator"))  # Respons.

@bp.post("/moderation/reports/<uuid:report_id>/evidence")  # Upload bukti.
@auth("buyer","merchant")  # Pelapor.
def evidence(report_id):  # Menyimpan foto.
    r=owned_report(report_id,True)  # Lock.
    require(r.status in {"draft","open"} and len(r.evidence)<5,"Evidence upload unavailable.",409)  # Batas.
    e=ReportEvidence(report_id=r.id,object_key=upload_image(request.files.get("file"),"reports"))  # Upload privat.
    db.session.add(e)  # Simpan bukti.
    r.status="open"  # Laporan memenuhi syarat.
    db.session.flush()  # ID.
    add_timeline(r,"REPORT_EVIDENCE_ADDED","Evidence received.")  # Audit.
    db.session.commit()  # Commit.
    return jsonify(evidence=serialize(e,"id","created_at")),201  # Respons.

@bp.get("/moderation/reports/<uuid:report_id>/evidence/<uuid:evidence_id>/url")  # Signed URL.
@auth()  # Pengguna.
def evidence_url(report_id,evidence_id):  # Validasi akses.
    r=owned_report(report_id)  # Ownership.
    e=get_or_404(ReportEvidence,evidence_id)  # Bukti.
    require(e.report_id==r.id,"Evidence not found.",404)  # Relasi.
    return jsonify(signed_url=signed_url(e.object_key))  # URL sementara.

@bp.get("/moderation/moderator/reports")  # Daftar laporan.
@auth("moderator")  # Moderator.
def all_reports():  # Semua laporan.
    q=db.select(Report)  # Query laporan.
    if request.args.get("account_id"):  # Filter akun.
        q=q.where(Report.reported_account_id==uid(request.args["account_id"]))  # Filter terikat.
    return jsonify(reports=[report_data(r,True) for r in rows(q.order_by(Report.created_at.desc()))])  # List.

@bp.get("/moderation/moderator/dashboard")  # Statistik.
@auth("moderator")  # Moderator.
def dashboard():  # Statistik laporan dan akun.
    accounts=internal_call("auth","GET","/auth/internal/moderation/accounts")  # Daftar akun halaman awal.
    count=db.session.scalar(db.select(db.func.count(Report.id)).where(Report.status.in_(["open","investigating"])))  # Laporan aktif.
    return jsonify(dashboard={"buyer_count":accounts.get("buyer_count"),"merchant_count":accounts.get("merchant_count"),"banned_identities":accounts.get("banned_identities"),"open_reports":count})  # Statistik.

@bp.get("/moderation/moderator/accounts")  # Daftar akun.
@auth("moderator")  # Moderator.
def accounts():  # Menggabungkan profil dan rating.
    p,l=limit_page()  # Pagination.
    accounts=internal_call("auth","GET",f"/auth/internal/moderation/accounts?page={p}&limit={l}")["accounts"]  # Daftar dari Auth.
    result=internal_call("reputation","POST","/reputation/internal/summaries",{"account_ids":[a["id"] for a in accounts]})["summaries"]  # Agregat rating.
    return jsonify(accounts=[{**a,**{k:v for k,v in result[a["id"]].items() if k!="id"}} for a in accounts])  # Gabungkan.

@bp.post("/moderation/moderator/reports/<uuid:report_id>/begin")  # Mulai investigasi.
@auth("moderator")  # Moderator.
def begin(report_id):  # Membuka investigasi.
    r=owned_report(report_id,True)  # Lock.
    require(r.status=="open" and r.evidence,"Report requires evidence.",409)  # Validasi.
    r.status="investigating"  # State.
    add_timeline(r,"INVESTIGATION_STARTED","Investigation started.")  # Audit.
    db.session.commit()  # Commit.
    return jsonify(report=report_data(r,True))  # Response.

@bp.post("/moderation/moderator/reports/<uuid:report_id>/notes")  # Catatan.
@auth("moderator")  # Moderator.
def note(report_id):  # Menyimpan temuan.
    r=owned_report(report_id,True)  # Lock.
    require(r.status=="investigating","Investigation not active.",409)  # State.
    add_timeline(r,"INVESTIGATION_NOTE",string(body().get("note"),"note",1,2000))  # Catatan.
    db.session.commit()  # Commit.
    return jsonify(message="Note saved.")  # Respons.

@bp.post("/moderation/moderator/reports/<uuid:report_id>/dismiss")  # Dismiss.
@auth("moderator")  # Moderator.
def dismiss(report_id):  # Menutup laporan.
    r=owned_report(report_id,True)  # Lock.
    require(r.status=="investigating","Investigation not active.",409)  # State.
    r.status="dismissed"  # State.
    add_timeline(r,"REPORT_DISMISSED",string(body().get("reason"),"reason",1,2000))  # Alasan.
    db.session.commit()  # Commit.
    return jsonify(report=report_data(r,True))  # Respons.

@bp.get("/moderation/moderator/reports/<uuid:report_id>/timeline")  # Timeline.
@auth("moderator")  # Moderator.
def timeline(report_id):  # Menampilkan investigasi.
    r=owned_report(report_id)  # Validasi.
    return jsonify(timeline=[serialize(t,"id","action","note","created_at") for t in rows(db.select(Timeline).where(Timeline.report_id==r.id).order_by(Timeline.created_at))])  # List.

def command_data(c):  # Serialisasi command.
    return serialize(c,"id","report_id","status","created_at","payload")  # Respons.

def execute_command(c):  # Menerapkan command idempotent.
    r=get_or_404(Report,c.report_id,True)  # Lock laporan.
    try:  # Memanggil Auth.
        result=internal_call("auth","PUT",f"/auth/internal/moderation/commands/{c.id}",c.payload)  # ID yang sama setiap retry.
        require(result["status"]=="applied","Command failed.",503)  # Memastikan diterapkan.
    except Exception:  # Menangani gangguan.
        c.status="failed"  # Memungkinkan retry.
        db.session.commit()  # Menyimpan status.
        return  # Berhenti.
    c.status="applied"  # Menandai sukses.
    r.sanction_type=c.payload["action"]  # Jenis sanksi.
    r.status="restored" if c.payload["action"]=="restore" else "sanctioned"  # Status laporan.
    add_timeline(r,"MODERATION_APPLIED",c.payload["reason"])  # Audit.
    emit("ACCOUNT_MODERATED",r.id,[r.reporter_id,r.reported_account_id])  # Notifikasi.
    db.session.commit()  # Commit.

def create_command(r,action,data):  # Membuat command sebelum request eksternal.
    require(not db.session.scalar(db.select(Command).where(Command.report_id==r.id,Command.status.in_(["pending","failed"])).limit(1)),"Resolve outstanding command first.",409)  # Mencegah command ganda.
    payload={"account_id":r.reported_account_id,"action":action,"reason":string(data.get("reason"),"reason",1,2000)}  # Data sanksi.
    if action=="suspend":  # Durasi suspend.
        payload["duration_hours"]=integer(data.get("duration_hours"),"duration_hours",1,8760)  # Durasi.
    c=Command(report_id=r.id,payload=payload)  # Command.
    db.session.add(c)  # Menyimpan.
    db.session.flush()  # ID.
    add_timeline(r,"MODERATION_COMMAND_CREATED",payload["reason"])  # Audit.
    db.session.commit()  # Durable.
    c=get_or_404(Command,c.id,True)  # Lock command.
    execute_command(c)  # Menerapkan.
    return jsonify(command=command_data(c)),202  # Respons command, bukan jaminan sukses.

@bp.post("/moderation/moderator/reports/<uuid:report_id>/sanction")  # Suspend/ban.
@auth("moderator")  # Moderator.
def sanction(report_id):  # Menangani sanksi.
    r=owned_report(report_id,True)  # Lock.
    require(r.status=="investigating" and r.evidence,"Investigation required.",409)  # Laporan valid.
    data=body()  # Payload.
    return create_command(r,enum(data.get("sanction_type"),{"suspend","ban"},"sanction_type"),data)  # Menerapkan.

@bp.post("/moderation/moderator/reports/<uuid:report_id>/restore-account")  # Restore suspend.
@auth("moderator")  # Moderator.
def restore(report_id):  # Pemulihan.
    r=owned_report(report_id,True)  # Lock.
    require(r.status=="sanctioned" and r.sanction_type=="suspend","Restore unavailable.",409)  # Bukan permanent ban.
    return create_command(r,"restore",body())  # Command.

@bp.get("/moderation/moderator/commands/<uuid:command_id>")  # Status command.
@auth("moderator")  # Moderator.
def command(command_id):  # Detail.
    return jsonify(command=command_data(get_or_404(Command,command_id)))  # Respons.

@bp.get("/moderation/moderator/reports/<uuid:report_id>/commands")  # Daftar command.
@auth("moderator")  # Moderator.
def commands(report_id):  # Menampilkan command.
    return jsonify(commands=[command_data(c) for c in rows(db.select(Command).where(Command.report_id==str(report_id)).order_by(Command.created_at))])  # List.

@bp.post("/moderation/moderator/commands/<uuid:command_id>/retry")  # Retry.
@auth("moderator")  # Moderator.
def retry(command_id):  # Mengulang command tertunda.
    c=get_or_404(Command,command_id,True)  # Lock.
    require(c.status in {"failed","pending"},"Command already applied.",409)  # Guard.
    execute_command(c)  # Retry idempotent.
    return jsonify(command=command_data(c))  # Respons.

@bp.get("/moderation/moderator/audit-logs")  # Audit log.
@auth("moderator")  # Moderator.
def audit_logs():  # Menampilkan aktivitas penting.
    return jsonify(logs=[serialize(a,"id","actor_id","actor_name","actor_role","action","resource_id","created_at") for a in rows(db.select(Audit).order_by(Audit.created_at.desc()))])  # List.

@bp.post("/moderation/internal/audit-events")  # Sink audit internal.
def ingest():  # Deduplikasi event.
    data=body()  # JSON.
    db.session.execute(insert(Audit).values(id=uid(data.get("event_id")),actor_id=data.get("actor_id"),actor_name=string(data.get("actor_name"),"actor_name",1,120),actor_role=string(data.get("actor_role"),"actor_role",1,20),action=string(data.get("action"),"action",1,80),resource_id=data.get("resource_id")).on_conflict_do_nothing(index_elements=["id"]))  # Menyimpan idempotent.
    db.session.commit()  # Commit.
    return jsonify(message="Audit accepted.")  # Response.
