import html
import os
import smtplib
import ssl
from email.message import EmailMessage
import httpx


def _has_smtp_vars() -> bool:
    host = os.getenv("SMTP_HOST", "").strip()
    username = os.getenv("SMTP_USERNAME", "").strip()
    password = os.getenv("SMTP_PASSWORD", "").strip()
    return bool(host and username and password)


def is_smtp_configured() -> bool:
    """Return True when an HTTPS email provider or SMTP server is configured."""
    if os.getenv("BREVO_API_KEY", "").strip():
        return True
    if os.getenv("RESEND_API_KEY", "").strip():
        return True
    if os.getenv("EMAIL_WEBHOOK_URL", "").strip():
        return True
    return _has_smtp_vars()


def _build_email_content(username: str, mill_name: str, reset_code: str) -> tuple[str, str, str]:
    subject = f"{mill_name} - Password Reset Code"
    text_body = (
        f"Hello {username},\n\n"
        f"We received a request to reset the password for your {mill_name} account.\n\n"
        f"Username: {username}\n"
        f"Password Reset Code: {reset_code}\n\n"
        f"This code expires in 15 minutes.\n"
        f"If you did not request a password reset, please ignore this email.\n"
    )
    safe_mill = html.escape(mill_name)
    safe_user = html.escape(username)
    safe_code = html.escape(reset_code)
    html_body = f"""
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #dbeafe; border-radius: 12px; padding: 24px; background: #ffffff; color: #0f172a;">
        <h2 style="margin-top: 0; color: #1e3a8a;">{safe_mill}</h2>
        <p>Hello <strong>{safe_user}</strong>,</p>
        <p>We received a request to reset your account password.</p>
        <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 14px; margin: 16px 0;">
            <div style="font-size: 13px; color: #475569;">Username: <strong>{safe_user}</strong></div>
            <div style="font-size: 24px; font-weight: 800; letter-spacing: 4px; color: #1d4ed8; margin-top: 6px;">{safe_code}</div>
        </div>
        <p style="font-size: 13px; color: #475569;">This reset code is valid for <strong>15 minutes</strong>.</p>
        <p style="font-size: 12px; color: #64748b;">If you did not request this, you can safely ignore this email.</p>
    </div>
    """
    return subject, text_body, html_body


def _send_via_brevo(
    api_key: str,
    to_email: str,
    from_email: str,
    mill_name: str,
    subject: str,
    text_body: str,
    html_body: str,
) -> None:
    sender_email = from_email or os.getenv("SMTP_FROM", "").strip() or os.getenv("SMTP_USERNAME", "").strip()
    if not sender_email:
        raise RuntimeError("Set SMTP_FROM (or SMTP_USERNAME) to your verified Brevo sender email.")

    resp = httpx.post(
        "https://api.brevo.com/v3/smtp/email",
        headers={
            "api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        json={
            "sender": {"name": mill_name, "email": sender_email},
            "to": [{"email": to_email}],
            "subject": subject,
            "textContent": text_body,
            "htmlContent": html_body,
        },
        timeout=15.0,
    )
    if resp.status_code >= 400:
        raise RuntimeError(f"Brevo API error ({resp.status_code}): {resp.text}")


def _send_via_resend(
    api_key: str,
    to_email: str,
    from_email: str,
    mill_name: str,
    subject: str,
    text_body: str,
    html_body: str,
) -> None:
    sender_email = from_email or os.getenv("SMTP_FROM", "").strip() or "onboarding@resend.dev"
    sender_header = sender_email if "<" in sender_email else f"{mill_name} <{sender_email}>"

    resp = httpx.post(
        "https://api.resend.com/emails",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        json={
            "from": sender_header,
            "to": [to_email],
            "subject": subject,
            "text": text_body,
            "html": html_body,
        },
        timeout=15.0,
    )
    if resp.status_code >= 400:
        raise RuntimeError(f"Resend API error ({resp.status_code}): {resp.text}")


def _send_via_webhook(
    webhook_url: str,
    to_email: str,
    username: str,
    mill_name: str,
    reset_code: str,
    subject: str,
    text_body: str,
    html_body: str,
) -> None:
    payload = {
        "to": to_email,
        "subject": subject,
        "text": text_body,
        "html": html_body,
        "username": username,
        "mill_name": mill_name,
        "reset_code": reset_code,
    }
    secret = os.getenv("EMAIL_WEBHOOK_SECRET", "").strip()
    if secret:
        payload["secret"] = secret

    resp = httpx.post(
        webhook_url,
        json=payload,
        follow_redirects=True,
        timeout=20.0,
    )
    body = (resp.text or "").strip()
    body_lower = body.lower()

    if resp.status_code == 403 and ("<html" in body_lower or "<!doctype" in body_lower):
        raise RuntimeError(
            "Email webhook returned 403 Forbidden. In Google Apps Script, set 'Who has access' to 'Anyone', deploy a new version, and update EMAIL_WEBHOOK_URL in Render."
        )
    if resp.status_code >= 400:
        raise RuntimeError(f"Email webhook error ({resp.status_code}): {body[:300]}")
    if body_lower.startswith("<!doctype") or body_lower.startswith("<html"):
        raise RuntimeError(
            "Email webhook returned an HTML page instead of OK. In Google Apps Script, set 'Who has access' to 'Anyone' and redeploy."
        )
    if "unauthorized" in body_lower:
        raise RuntimeError(
            "Email webhook rejected EMAIL_WEBHOOK_SECRET as Unauthorized. Ensure EMAIL_WEBHOOK_SECRET in Render matches the secret in your Google Apps Script."
        )
    if body_lower and "error" in body_lower and not body_lower.startswith("ok"):
        raise RuntimeError(f"Email webhook returned an error: {body[:300]}")


def send_password_reset_email(
    to_email: str,
    username: str,
    mill_name: str,
    reset_code: str,
) -> None:
    """Send a password reset verification code over HTTPS email API or SMTP."""
    subject, text_body, html_body = _build_email_content(username, mill_name, reset_code)
    from_addr = os.getenv("SMTP_FROM", "").strip() or os.getenv("SMTP_USERNAME", "").strip()

    # Prefer HTTPS (port 443) providers because Render Free Tier blocks outbound SMTP ports 25/465/587.
    brevo_key = os.getenv("BREVO_API_KEY", "").strip()
    if brevo_key:
        _send_via_brevo(brevo_key, to_email, from_addr, mill_name, subject, text_body, html_body)
        return

    resend_key = os.getenv("RESEND_API_KEY", "").strip()
    if resend_key:
        _send_via_resend(resend_key, to_email, from_addr, mill_name, subject, text_body, html_body)
        return

    webhook_url = os.getenv("EMAIL_WEBHOOK_URL", "").strip()
    if webhook_url:
        _send_via_webhook(webhook_url, to_email, username, mill_name, reset_code, subject, text_body, html_body)
        return

    host = os.getenv("SMTP_HOST", "").strip()
    port_raw = os.getenv("SMTP_PORT", "587").strip()
    username_cfg = os.getenv("SMTP_USERNAME", "").strip()
    password_cfg = os.getenv("SMTP_PASSWORD", "").strip()
    if "gmail" in host.lower():
        password_cfg = password_cfg.replace(" ", "")
    use_ssl = os.getenv("SMTP_USE_SSL", "").strip().lower() in ("1", "true", "yes")

    try:
        port = int(port_raw)
    except ValueError:
        port = 587

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"{mill_name} <{from_addr or username_cfg}>"
    msg["To"] = to_email
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    context = ssl.create_default_context()
    try:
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
    except OSError as exc:
        if getattr(exc, "errno", None) == 101:
            raise RuntimeError(
                "SMTP port blocked on Render Free Tier ([Errno 101] Network is unreachable). "
                "Please configure BREVO_API_KEY, RESEND_API_KEY, or EMAIL_WEBHOOK_URL (HTTPS port 443) in Render Environment."
            ) from exc
        raise
