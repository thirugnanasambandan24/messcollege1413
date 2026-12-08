from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import secrets
from typing import Any, Dict, Optional

import bcrypt
import jwt

from app.config import get_settings

settings = get_settings()


def hash_password(plain_password: str) -> str:
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(plain_password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        return False


def create_access_token(data: Dict[str, Any], expires_minutes: Optional[int] = None) -> str:
    to_encode = data.copy()
    expire_delta = timedelta(minutes=expires_minutes or settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    now = datetime.now(timezone.utc)
    to_encode.update({"exp": now + expire_delta, "iat": now, "jti": secrets.token_hex(16)})
    return jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> Dict[str, Any]:
    return jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])


def generate_opaque_qr_token() -> str:
    """
    Generate an unpredictable, signed opaque QR token that carries zero student PII.
    Format: CMQR.<random_24_bytes_urlsafe>.<hmac_sig_16_hex>
    """
    nonce = secrets.token_urlsafe(24)
    sig = hmac.new(
        settings.QR_SIGNING_SECRET.encode("utf-8"),
        nonce.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:16]
    return f"CMQR.{nonce}.{sig}"


def verify_qr_token_signature(token: str) -> bool:
    if not token or not token.startswith("CMQR."):
        return False
    parts = token.split(".")
    if len(parts) != 3:
        return False
    _, nonce, provided_sig = parts
    expected_sig = hmac.new(
        settings.QR_SIGNING_SECRET.encode("utf-8"),
        nonce.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:16]
    return hmac.compare_digest(provided_sig, expected_sig)


def hash_qr_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def generate_booking_reference(prefix: str = "MESS") -> str:
    date_part = datetime.now(timezone.utc).strftime("%y%m%d")
    rand_part = secrets.token_hex(3).upper()
    return f"{prefix}-{date_part}-{rand_part}"
