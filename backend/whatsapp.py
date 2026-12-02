import urllib.parse
import logging
from typing import Optional, Dict, Any
import httpx
from sqlalchemy.orm import Session
import models

logger = logging.getLogger(__name__)


def get_whatsapp_settings(db: Session) -> Dict[str, str]:
    """Retrieves WhatsApp alert configuration from mill_settings."""
    keys = [
        "whatsapp_alerts_enabled",
        "whatsapp_phone_number",
        "whatsapp_api_key",
        "whatsapp_provider",  # 'callmebot', 'custom_webhook', 'wa_link'
        "whatsapp_custom_url"
    ]
    settings = {}
    for k in keys:
        record = db.query(models.MillSetting).filter(models.MillSetting.key == k).first()
        settings[k] = record.value if record and record.value else ""

    # Defaults
    if not settings.get("whatsapp_alerts_enabled"):
        settings["whatsapp_alerts_enabled"] = "true"
    if not settings.get("whatsapp_phone_number"):
        settings["whatsapp_phone_number"] = "917845079109"

    return settings


def clean_phone_number(phone: str) -> str:
    """Standardizes phone number for WhatsApp (e.g. 919876543210)."""
    digits = "".join(filter(str.isdigit, phone))
    # If standard 10 digit Indian number without country code, prepend 91
    if len(digits) == 10:
        return f"91{digits}"
    # If 11 digits starting with 0, replace 0 with 91
    if len(digits) == 11 and digits.startswith("0"):
        return f"91{digits[1:]}"
    return digits


def format_stock_alert_message(
    product_name: str,
    quantity: float,
    unit: str,
    minimum_stock: float,
    tamil_name: Optional[str] = None
) -> str:
    """Formats a rich WhatsApp alert message."""
    deficit = max(0.0, minimum_stock - quantity)
    tamil_str = f" ({tamil_name})" if tamil_name else ""

    if quantity <= 0:
        header = "🚨 *SARAVANAN RICE MILL - OUT OF STOCK ALERT* 🚨"
        status_line = "❌ *STATUS: COMPLETELY OUT OF STOCK*"
    else:
        header = "⚠️ *SARAVANAN RICE MILL - LOW STOCK ALERT* ⚠️"
        status_line = "⚠️ *STATUS: BELOW MINIMUM LEVEL*"

    msg = (
        f"{header}\n\n"
        f"{status_line}\n"
        f"📦 *Product:* {product_name}{tamil_str}\n"
        f"📉 *Current Stock:* {quantity:.2f} {unit}\n"
        f"🛑 *Minimum Required:* {minimum_stock:.2f} {unit}\n"
        f"🔻 *Deficit / Need:* {deficit:.2f} {unit}\n\n"
        f"⚡ _Please restock this item soon!_\n"
        f"🌾 _Saravanan Rice Mill System Notification_"
    )
    return msg


def get_whatsapp_click_link(phone: str, message: str) -> str:
    """Generates a wa.me click-to-chat URL."""
    clean_phone = clean_phone_number(phone)
    encoded = urllib.parse.quote(message)
    return f"https://wa.me/{clean_phone}?text={encoded}"


def send_whatsapp_notification(
    db: Session,
    product_name: str,
    quantity: float,
    unit: str,
    minimum_stock: float,
    tamil_name: Optional[str] = None,
    target_phone: Optional[str] = None
) -> Dict[str, Any]:
    """
    Sends WhatsApp alert:
    1. Generates direct wa.me link
    2. If API Key (CallMeBot) or Webhook is configured, sends directly via HTTP
    """
    cfg = get_whatsapp_settings(db)
    phone = clean_phone_number(target_phone or cfg.get("whatsapp_phone_number", "917845079109"))
    message = format_stock_alert_message(product_name, quantity, unit, minimum_stock, tamil_name)
    wa_link = get_whatsapp_click_link(phone, message)

    api_key = cfg.get("whatsapp_api_key", "").strip()
    api_sent = False
    api_response = ""

    # CallMeBot Free WhatsApp API dispatch if apikey is configured
    if api_key and phone:
        try:
            callmebot_url = f"https://api.callmebot.com/whatsapp.php?phone={phone}&text={urllib.parse.quote(message)}&apikey={api_key}"
            with httpx.Client(timeout=10.0) as client:
                res = client.get(callmebot_url)
                api_sent = (res.status_code == 200)
                api_response = res.text
        except Exception as e:
            logger.error(f"WhatsApp API dispatch error: {e}")
            api_response = str(e)

    # Custom Webhook dispatch if configured
    custom_url = cfg.get("whatsapp_custom_url", "").strip()
    if custom_url and not api_sent:
        try:
            with httpx.Client(timeout=10.0) as client:
                res = client.post(custom_url, json={
                    "phone": phone,
                    "message": message,
                    "product": product_name,
                    "quantity": quantity,
                    "minimum_stock": minimum_stock
                })
                api_sent = (res.status_code in (200, 201, 202))
                api_response = res.text
        except Exception as e:
            logger.error(f"WhatsApp custom webhook error: {e}")

    return {
        "status": "success",
        "phone": phone,
        "product_name": product_name,
        "message": message,
        "whatsapp_url": wa_link,
        "api_sent": api_sent,
        "api_response": api_response
    }
