"""SMTP delivery dengan TLS dan retry."""
import os  # Membaca environment.
import ssl  # TLS context.
import smtplib  # SMTP client.
from email.message import EmailMessage  # Membuat email.
from datetime import timedelta  # Retry.
from common.core import db,utcnow,internal_call  # Utility.
from notification_service.models import Notification  # Model.

def send_email(address,subject,text):  # Mengirim email melalui SMTP.
    message=EmailMessage()  # Membuat pesan.
    message["From"]=os.environ["SMTP_FROM"]  # Pengirim.
    message["To"]=address  # Penerima.
    message["Subject"]=subject  # Subject.
    message.set_content(text)  # Plain text.
    context=ssl.create_default_context()  # Memvalidasi sertifikat TLS.
    with smtplib.SMTP(os.environ["SMTP_HOST"],int(os.getenv("SMTP_PORT","587")),timeout=10) as smtp:  # Koneksi SMTP.
        smtp.starttls(context=context)  # TLS wajib.
        smtp.login(os.environ["SMTP_USERNAME"],os.environ["SMTP_PASSWORD"])  # Autentikasi.
        smtp.send_message(message)  # Mengirim email.

def delivery_one():  # Worker email.
    n=db.session.scalar(db.select(Notification).where(Notification.email_status=="pending",Notification.next_attempt<=utcnow()).with_for_update(skip_locked=True).limit(1))  # Lock antrean.
    if not n:  # Antrean kosong.
        db.session.rollback()  # Melepas transaksi.
        return False  # Berhenti.
    try:  # Mengirim email.
        user=internal_call("auth","GET",f"/auth/internal/accounts/{n.account_id}")["user"]  # Mengambil alamat penerima.
        send_email(user["email"],f"Berkongsi: {n.title}",n.message)  # Kirim email.
        n.email_status="sent"  # Menandai delivered.
    except Exception:  # Mengatur retry.
        n.attempts+=1  # Menghitung retry.
        n.next_attempt=utcnow()+timedelta(seconds=min(300,2**min(n.attempts,8)))  # Backoff.
        if n.attempts>=10:  # Batas percobaan.
            n.email_status="failed"  # Memerlukan penanganan admin.
    db.session.commit()  # Menyimpan status.
    return True  # Ada pekerjaan.
