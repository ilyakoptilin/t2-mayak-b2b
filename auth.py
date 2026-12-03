import base64
import hashlib
import hmac
import json
import os
import time
from dataclasses import dataclass
from pathlib import Path

import bcrypt
from dotenv import load_dotenv
from fastapi import HTTPException, Request, status


PROJECT_DIR = Path(__file__).resolve().parent
load_dotenv(PROJECT_DIR / ".env")

COOKIE_NAME = "mayak_session"
SESSION_TTL_SECONDS = int(os.getenv("MAYAK_SESSION_TTL_SECONDS", "28800"))
COOKIE_SECURE = os.getenv("MAYAK_COOKIE_SECURE", "false").casefold() == "true"


@dataclass(frozen=True)
class Employee:
    username: str
    display_name: str


def _setting(name: str) -> str:
    return os.getenv(name, "").strip()


def auth_is_configured() -> bool:
    return bool(
        _setting("MAYAK_AUTH_USERNAME")
        and (_setting("MAYAK_AUTH_PASSWORD_HASH") or _setting("MAYAK_AUTH_PASSWORD"))
        and _setting("MAYAK_SESSION_SECRET")
    )


def verify_credentials(username: str, password: str) -> bool:
    expected_username = _setting("MAYAK_AUTH_USERNAME")
    if not expected_username or not hmac.compare_digest(username, expected_username):
        return False

    password_hash = _setting("MAYAK_AUTH_PASSWORD_HASH")
    if password_hash:
        try:
            return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
        except ValueError:
            return False

    expected_password = _setting("MAYAK_AUTH_PASSWORD")
    return bool(expected_password) and hmac.compare_digest(password, expected_password)


def _encode_part(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).decode("ascii").rstrip("=")


def _decode_part(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def create_session(employee: Employee) -> str:
    payload = {
        "sub": employee.username,
        "name": employee.display_name,
        "exp": int(time.time()) + SESSION_TTL_SECONDS,
    }
    encoded_payload = _encode_part(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    )
    signature = hmac.new(
        _setting("MAYAK_SESSION_SECRET").encode("utf-8"),
        encoded_payload.encode("ascii"),
        hashlib.sha256,
    ).digest()
    return f"{encoded_payload}.{_encode_part(signature)}"


def read_session(token: str) -> Employee | None:
    secret = _setting("MAYAK_SESSION_SECRET")
    if not secret or "." not in token:
        return None

    encoded_payload, encoded_signature = token.split(".", 1)
    expected_signature = hmac.new(
        secret.encode("utf-8"), encoded_payload.encode("ascii"), hashlib.sha256
    ).digest()
    try:
        supplied_signature = _decode_part(encoded_signature)
        payload = json.loads(_decode_part(encoded_payload))
    except (ValueError, json.JSONDecodeError, UnicodeDecodeError):
        return None

    if not hmac.compare_digest(supplied_signature, expected_signature):
        return None
    if int(payload.get("exp", 0)) <= int(time.time()):
        return None

    username = str(payload.get("sub") or "").strip()
    display_name = str(payload.get("name") or username).strip()
    if not username:
        return None
    return Employee(username=username, display_name=display_name)


def optional_employee(request: Request) -> Employee | None:
    token = request.cookies.get(COOKIE_NAME, "")
    return read_session(token) if token else None


def require_employee(request: Request) -> Employee:
    employee = optional_employee(request)
    if employee is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Требуется вход сотрудника",
        )
    return employee
