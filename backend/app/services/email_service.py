"""Gmail SMTP email helper for CARE CONNECT password resets."""
from email.message import EmailMessage
import smtplib
import ssl

from app.core.config import get_settings


def is_gmail_smtp_configured() -> bool:
    settings = get_settings()
    return bool(settings.SMTP_USER.strip() and settings.SMTP_PASSWORD.strip())


def mask_email(addr: str) -> str:
    if "@" not in addr:
        return ""
    local, domain = addr.split("@", 1)
    if len(local) <= 2:
        return f"{local[0]}***@{domain}"
    return f"{local[:2]}***@{domain}"


def send_password_reset_email(
    recipient_email: str,
    full_name: str,
    reset_link: str,
    otp_code: str,
    expires_minutes: int = 15,
) -> None:
    """Send a password reset link and 6-digit OTP code using Gmail SMTP (STARTTLS)."""
    settings = get_settings()
    sender_email = settings.SMTP_USER.strip()
    app_password = settings.SMTP_PASSWORD.replace(" ", "").strip()

    msg = EmailMessage()
    msg["Subject"] = "CARE CONNECT — Password Reset Link & Verification Code"
    msg["From"] = f"{settings.SMTP_FROM_NAME} <{sender_email}>"
    msg["To"] = recipient_email

    plain_body = (
        f"Hello {full_name},\n\n"
        f"We received a request to reset your CARE CONNECT password.\n\n"
        f"Option 1 — Click this link to set a new password:\n"
        f"{reset_link}\n\n"
        f"Option 2 — Enter this 6-digit Verification Code on the Forgot Password screen:\n"
        f"OTP Code: {otp_code}\n\n"
        f"This link and code expire in {expires_minutes} minutes.\n"
        f"If you did not request this, you can safely ignore this email.\n\n"
        f"— CARE CONNECT Rural Digital Healthcare\n"
    )

    html_body = f"""
    <div style="font-family: Inter, Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #f8fafc; padding: 24px; border-radius: 16px;">
      <div style="background: linear-gradient(135deg, #0a2540, #1d4ed8, #0d9488); color: #ffffff; padding: 20px 24px; border-radius: 12px;">
        <h2 style="margin: 0; font-size: 20px;">CARE CONNECT</h2>
        <p style="margin: 4px 0 0; font-size: 12px; opacity: 0.9;">Password Reset Verification</p>
      </div>
      <div style="background: #ffffff; padding: 24px; border-radius: 12px; margin-top: 16px; border: 1px solid #e2e8f0; color: #0f172a;">
        <p style="margin-top: 0;">Hello <strong>{full_name}</strong>,</p>
        <p style="font-size: 14px; color: #334155;">Use either the reset button or the 6-digit code below to update your CARE CONNECT password:</p>
        <div style="text-align: center; margin: 22px 0;">
          <a href="{reset_link}" style="display: inline-block; background: #0284c7; color: #ffffff; text-decoration: none; font-weight: 700; padding: 12px 24px; border-radius: 10px; font-size: 14px;">
            Reset CARE CONNECT Password
          </a>
        </div>
        <div style="background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 10px; padding: 14px; text-align: center; margin: 16px 0;">
          <div style="font-size: 11px; color: #0369a1; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 700;">6-Digit Verification Code</div>
          <div style="font-size: 28px; font-weight: 800; letter-spacing: 6px; color: #0a2540; margin-top: 4px;">{otp_code}</div>
        </div>
        <p style="font-size: 12px; color: #64748b;">
          Expires in {expires_minutes} minutes. Direct link:<br />
          <a href="{reset_link}" style="color: #0284c7; word-break: break-all;">{reset_link}</a>
        </p>
      </div>
    </div>
    """

    msg.set_content(plain_body)
    msg.add_alternative(html_body, subtype="html")

    context = ssl.create_default_context()
    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=20) as server:
        server.ehlo()
        server.starttls(context=context)
        server.ehlo()
        server.login(sender_email, app_password)
        server.send_message(msg)


def send_email_verification_otp(
    recipient_email: str,
    otp_code: str,
    expires_minutes: int = 15,
) -> None:
    """Send a 6-digit registration email verification OTP code via Gmail SMTP (STARTTLS)."""
    settings = get_settings()
    sender_email = settings.SMTP_USER.strip()
    app_password = settings.SMTP_PASSWORD.replace(" ", "").strip()

    msg = EmailMessage()
    msg["Subject"] = "CARE CONNECT — Gmail Verification Code"
    msg["From"] = f"{settings.SMTP_FROM_NAME} <{sender_email}>"
    msg["To"] = recipient_email

    plain_body = (
        f"Hello,\n\n"
        f"Use this 6-digit verification code to verify your email address on CARE CONNECT:\n\n"
        f"Verification Code: {otp_code}\n\n"
        f"This code expires in {expires_minutes} minutes.\n"
        f"If you did not request this, you can safely ignore this email.\n\n"
        f"— CARE CONNECT Rural Digital Healthcare\n"
    )

    html_body = f"""
    <div style="font-family: Inter, Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #f8fafc; padding: 24px; border-radius: 16px;">
      <div style="background: linear-gradient(135deg, #0a2540, #1d4ed8, #0d9488); color: #ffffff; padding: 20px 24px; border-radius: 12px;">
        <h2 style="margin: 0; font-size: 20px;">CARE CONNECT</h2>
        <p style="margin: 4px 0 0; font-size: 12px; opacity: 0.9;">Gmail Address Verification</p>
      </div>
      <div style="background: #ffffff; padding: 24px; border-radius: 12px; margin-top: 16px; border: 1px solid #e2e8f0; color: #0f172a;">
        <p style="margin-top: 0;">Hello,</p>
        <p style="font-size: 14px; color: #334155;">Enter the 6-digit verification code below to confirm your email address and complete your CARE CONNECT registration:</p>
        <div style="background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 10px; padding: 16px; text-align: center; margin: 20px 0;">
          <div style="font-size: 11px; color: #0369a1; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 700;">6-Digit Verification Code</div>
          <div style="font-size: 30px; font-weight: 800; letter-spacing: 6px; color: #0a2540; margin-top: 4px;">{otp_code}</div>
        </div>
        <p style="font-size: 12px; color: #64748b;">This code expires in {expires_minutes} minutes. Do not share it with anyone.</p>
      </div>
    </div>
    """

    msg.set_content(plain_body)
    msg.add_alternative(html_body, subtype="html")

    context = ssl.create_default_context()
    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=20) as server:
        server.ehlo()
        server.starttls(context=context)
        server.ehlo()
        server.login(sender_email, app_password)
        server.send_message(msg)
