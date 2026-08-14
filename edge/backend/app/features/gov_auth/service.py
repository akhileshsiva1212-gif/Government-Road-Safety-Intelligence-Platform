"""GRSIP auth service — password hashing, JWT issuing/validation, role checks.

Uses the python-jose + passlib dependencies that already ship with the backend.
Only `gov_*` endpoints depend on this; the original NexaSecure edge endpoints
remain open exactly as before.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import get_settings
from app.db.database import SessionLocal
from app.db.gov_models import GovUser

ALGORITHM = "HS256"

# pbkdf2_sha256: pure-Python passlib scheme (avoids the passlib/bcrypt 4.x
# incompatibility on newer bcrypt wheels).
pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")

_bearer = HTTPBearer(auto_error=False)

ROLES = ("admin", "officer", "engineer", "operator", "viewer")

ROLE_LABELS = {
    "admin": "System Administrator",
    "officer": "Department Officer",
    "engineer": "Engineer",
    "operator": "Operator",
    "viewer": "Viewer",
}


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return pwd_context.verify(plain, hashed)
    except ValueError:
        return False


def create_access_token(user: GovUser) -> str:
    settings = get_settings()
    expires = datetime.now(timezone.utc) + timedelta(minutes=settings.jwt_expire_minutes * 8)
    payload = {
        "sub": user.id,
        "username": user.username,
        "role": user.role,
        "exp": expires,
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=ALGORITHM)


def _decode_token(token: str) -> dict:
    settings = get_settings()
    try:
        return jwt.decode(token, settings.jwt_secret, algorithms=[ALGORITHM])
    except JWTError as exc:  # expired, malformed, wrong signature
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session. Please sign in again.",
        ) from exc


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> GovUser:
    """FastAPI dependency: resolve the authenticated GRSIP user from the bearer token."""
    if credentials is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")
    payload = _decode_token(credentials.credentials)
    with SessionLocal() as session:
        user = session.get(GovUser, payload.get("sub", ""))
    if user is None or user.status != "active":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account not found or disabled.")
    return user


def require_role(*allowed: str):
    """Dependency factory: allow only the given roles (admin always passes)."""

    def _check(user: GovUser = Depends(get_current_user)) -> GovUser:
        if user.role != "admin" and user.role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your role does not permit this action.",
            )
        return user

    return _check
