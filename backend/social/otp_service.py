"""
Email OTP Service for VeriGram using Google Gmail SMTP (with dev-mode console fallback).
"""
import hashlib
import logging
import os
import secrets
import smtplib
from datetime import timedelta
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from django.contrib.auth.hashers import make_password
from django.utils import timezone

from .models import EmailOTP

logger = logging.getLogger(__name__)

OTP_EXPIRATION_MINUTES = 10
OTP_MAX_ATTEMPTS = 5
OTP_COOLDOWN_SECONDS = 60


def _hash_otp(otp: str) -> str:
    return hashlib.sha256(otp.encode('utf-8')).hexdigest()


def _generate_otp() -> str:
    return f'{secrets.randbelow(900000) + 100000}'


def _smtp_configured() -> bool:
    dev_mode = os.environ.get('OTP_DEV_MODE', 'true').strip().lower() in ('1', 'true', 'yes')
    if dev_mode:
        return False
    user = os.environ.get('SMTP_USERNAME', '').strip()
    pw = os.environ.get('SMTP_PASSWORD', '').strip()
    if not user or user == 'your_email@gmail.com':
        return False
    if not pw or pw == 'your_app_password':
        return False
    return True


def _deliver_otp_email(email: str, otp: str) -> None:
    if not _smtp_configured():
        print(f"\n{'=' * 60}")
        print("  VERIGRAM DEV MODE OTP")
        print(f"  Email   : {email}")
        print(f"  OTP     : {otp}")
        print(f"  Expires : {OTP_EXPIRATION_MINUTES} minutes")
        print(f"{'=' * 60}\n", flush=True)
        return

    smtp_host = os.environ.get('SMTP_HOST', 'smtp.gmail.com').strip()
    smtp_port = int(os.environ.get('SMTP_PORT', '587'))
    use_tls = os.environ.get('SMTP_USE_TLS', 'true').strip().lower() in ('1', 'true', 'yes')
    smtp_user = os.environ.get('SMTP_USERNAME', '').strip()
    smtp_pass = os.environ.get('SMTP_PASSWORD', '').strip()
    smtp_from = os.environ.get('SMTP_FROM', f'VeriGram <{smtp_user}>').strip()

    body = f"""
    <html><body style="font-family: sans-serif; background: #0a0e1a; color: #e2e8f0; padding: 40px;">
    <div style="max-width: 500px; margin: auto; background: #1a2035; border-radius: 12px; padding: 32px;">
      <h1 style="color: #818cf8; margin-top: 0;">VeriGram</h1>
      <p>Your account verification code is:</p>
      <div style="font-size: 36px; font-weight: bold; color: #818cf8; letter-spacing: 8px; padding: 16px 0;">
        {otp}
      </div>
      <p style="color: #94a3b8;">This code expires in {OTP_EXPIRATION_MINUTES} minutes.</p>
      <p style="color: #94a3b8; font-size: 12px;">
        If you did not request this, please ignore this email.
      </p>
    </div>
    </body></html>
    """

    msg = MIMEMultipart('alternative')
    msg['Subject'] = 'Your VeriGram Verification Code'
    msg['From'] = smtp_from
    msg['To'] = email
    msg.attach(MIMEText(body, 'html'))

    with smtplib.SMTP(smtp_host, smtp_port, timeout=15) as server:
        if use_tls:
            server.starttls()
        server.login(smtp_user, smtp_pass)
        server.sendmail(smtp_from, email, msg.as_string())


def create_and_send_otp(email: str, username: str, raw_password: str, bio: str) -> None:
    otp = _generate_otp()
    expires_at = timezone.now() + timedelta(minutes=OTP_EXPIRATION_MINUTES)
    EmailOTP.objects.update_or_create(
        email=email,
        defaults={
            'username': username,
            'password_hash': make_password(raw_password),
            'bio': bio,
            'otp_hash': _hash_otp(otp),
            'expires_at': expires_at,
            'attempts': 0,
        },
    )
    _deliver_otp_email(email, otp)


def resend_existing_otp(email: str) -> tuple[bool, str]:
    record = EmailOTP.objects.filter(email=email).first()
    if not record:
        return False, 'No pending registration found for this email. Please register again.'

    elapsed = (timezone.now() - record.created_at).total_seconds()
    if elapsed < OTP_COOLDOWN_SECONDS:
        remaining = int(OTP_COOLDOWN_SECONDS - elapsed)
        return False, f'Please wait {remaining} seconds before requesting a new OTP.'

    otp = _generate_otp()
    record.otp_hash = _hash_otp(otp)
    record.expires_at = timezone.now() + timedelta(minutes=OTP_EXPIRATION_MINUTES)
    record.attempts = 0
    record.save()
    _deliver_otp_email(email, otp)
    return True, 'A new verification code has been sent to your email.'


def verify_registration_otp(email: str, otp_code: str) -> tuple[EmailOTP | None, str]:
    record = EmailOTP.objects.filter(email=email).first()
    if not record:
        return None, 'No pending OTP found for this email. Please register again.'

    if timezone.now() > record.expires_at:
        record.delete()
        return None, 'The OTP has expired. Please register again.'

    if record.attempts >= OTP_MAX_ATTEMPTS:
        record.delete()
        return None, 'Too many incorrect attempts. Please register again.'

    if _hash_otp(otp_code.strip()) != record.otp_hash:
        record.attempts += 1
        record.save(update_fields=['attempts'])
        remaining = OTP_MAX_ATTEMPTS - record.attempts
        return None, f'Incorrect OTP. {remaining} attempt(s) remaining.'

    return record, ''

