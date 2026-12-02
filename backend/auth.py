import hashlib
import secrets
import hmac
import time
import os
from typing import Optional

def _load_secret_key() -> str:
    configured_key = os.getenv("RICE_MILL_SECRET_KEY")
    if configured_key:
        return configured_key

    # Keep a stable random key on this backend so users can stay signed in
    # across restarts without shipping the signing secret in the source code.
    data_dir = os.getenv("RICE_MILL_DATA_DIR") or os.path.dirname(os.path.abspath(__file__))
    key_file = os.path.join(data_dir, ".secret_key")
    try:
        with open(key_file, "r", encoding="utf-8") as secret_file:
            existing_key = secret_file.read().strip()
            if existing_key:
                return existing_key
    except FileNotFoundError:
        pass

    generated_key = secrets.token_urlsafe(48)
    os.makedirs(os.path.dirname(key_file), exist_ok=True)
    try:
        with open(key_file, "x", encoding="utf-8") as secret_file:
            secret_file.write(generated_key)
    except FileExistsError:
        with open(key_file, "r", encoding="utf-8") as secret_file:
            generated_key = secret_file.read().strip()
    return generated_key


SECRET_KEY = _load_secret_key()
TOKEN_EXPIRY_SECONDS = 86400 * 7  # 7 days


def hash_password(password: str) -> tuple[str, str]:
    """Generates a secure salt and PBKDF2-SHA256 password hash."""
    salt = secrets.token_hex(16)
    key = hashlib.pbkdf2_hmac(
        'sha256',
        password.encode('utf-8'),
        salt.encode('utf-8'),
        100000
    )
    return key.hex(), salt


def verify_password(password: str, salt: str, password_hash: str) -> bool:
    """Verifies a plain password against the stored salt and hash."""
    key = hashlib.pbkdf2_hmac(
        'sha256',
        password.encode('utf-8'),
        salt.encode('utf-8'),
        100000
    )
    return hmac.compare_digest(key.hex(), password_hash)


def create_token(user_id: int, username: str, role: str) -> str:
    """Creates a simple tamper-proof signed session token."""
    timestamp = int(time.time())
    payload = f"{user_id}:{username}:{role}:{timestamp}"
    signature = hmac.new(
        SECRET_KEY.encode('utf-8'),
        payload.encode('utf-8'),
        hashlib.sha256
    ).hexdigest()
    return f"{payload}:{signature}"


def verify_token(token: str) -> Optional[dict]:
    """Verifies and decodes a signed session token."""
    try:
        parts = token.split(":")
        if len(parts) != 5:
            return None
        user_id, username, role, timestamp_str, sig = parts
        payload = f"{user_id}:{username}:{role}:{timestamp_str}"
        expected_sig = hmac.new(
            SECRET_KEY.encode('utf-8'),
            payload.encode('utf-8'),
            hashlib.sha256
        ).hexdigest()

        if not hmac.compare_digest(sig, expected_sig):
            return None

        created_time = int(timestamp_str)
        if time.time() - created_time > TOKEN_EXPIRY_SECONDS:
            return None

        return {
            "user_id": int(user_id),
            "username": username,
            "role": role
        }
    except Exception:
        return None
