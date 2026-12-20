import os
import smtplib
import ssl
from email.message import EmailMessage


def is_smtp_configured() -> bool:
    host = os.getenv("SMTP_HOST", "").strip()
    username = os.getenv("SMTP_USERNAME", "").strip()
    password = os.getenv("SMTP_PASSWORD", "").strip()
    return bool(host and username and password)


def send_password_reset_email(
    to_email: str,
    username: str,
    mill_name: str,
    reset_code: str,
) -> None:
    """Sends a password reset verification code to the user's registered email address."""
    host = os.getenv("SMTP_HOST", "").strip()
    port_raw = os.getenv("SMTP_PORT", "587").strip()
    username_cfg = os.getenv("SMTP_USERNAME", "").strip()
    password_cfg = os.getenv("SMTP_PASSWORD", "").strip()
    if "gmail" in host.lower():
        password_cfg = password_cfg.replace(" ", "")
    from_addr = os.getenv("SMTP_FROM", "").strip() or username_cfg
    use_ssl = os.getenv("SMTP_USE_SSL", "").strip().lower() in ("1", "true", "yes")

    try:
        port = int(port_raw)
    except ValueError:
        port = 587

    msg = EmailMessage()
    msg["Subject"] = f"{mill_name} - Password Reset Code"
    msg["From"] = f"{mill_name} <{from_addr}>"
    msg["To"] = to_email

    text_body = (
        f"Hello {username},\n\n"
        f"We received a request to reset the password for your {mill_name} account.\n\n"
        f"Username: {username}\n"
        f"Password Reset Code: {reset_code}\n\n"
        f"This code expires in 15 minutes.\n"
        f"If you did not request a password reset, please ignore this email.\n"
    )
    html_body = f"""
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #dbeafe; border-radius: 12px; padding: 24px; background: #ffffff; color: #0f172a;">
        <h2 style="margin-top: 0; color: #1e3a8a;">{mill_name}</h2>
        <p>Hello <strong>{username}</strong>,</p>
        <p>We received a request to reset your account password.</p>
        <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 14px; margin: 16px 0;">
            <div style="font-size: 13px; color: #475569;">Username: <strong>{username}</strong></div>
            <div style="font-size: 24px; font-weight: 800; letter-spacing: 4px; color: #1d4ed8; margin-top: 6px;">{reset_code}</div>
        </div>
        <p style="font-size: 13px; color: #475569;">This reset code is valid for <strong>15 minutes</strong>.</p>
        <p style="font-size: 12px; color: #64748b;">If you did not request this, you can safely ignore this email.</p>
    </div>
    """

    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    context = ssl.create_default_context()
    if use_ssl or port == 465:
        with smtplib.SMTP_SSL(host, port, timeout=15, context=context) as server:
            server.login(username_cfg, password_cfg)
            server.send_message(msg)
    else:
        with smtplib.SMTP(host, port, timeout=15) as server:
            server.ehlo()
            server.starttls(context=context)
            server.ehlo()
            server.login(username_cfg, password_cfg)
            server.send_message(msg)
