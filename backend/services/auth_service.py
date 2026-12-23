"""Authentication, Argon2 password hashing, and SQLite session management."""

from __future__ import annotations

import hashlib
import logging
import os
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from backend.config import get_settings
from backend.database import get_db
from backend.models import AdminUser, AuthSession

logger = logging.getLogger(__name__)
_ph = PasswordHasher()


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def hash_password(password: str) -> str:
    return _ph.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _ph.verify(password_hash, password)
    except (VerifyMismatchError, InvalidHashError):
        return False


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def bootstrap_admin_user(db: Session) -> None:
    """Create the initial administrator account if none exists.

    Never uses a hardcoded default password: reads ADMIN_PASSWORD from env or
    generates a random password and persists it once to /data/.initial_admin_password.
    """
    existing = db.execute(select(AdminUser).limit(1)).scalar_one_or_none()
    if existing is not None:
        return

    cfg = get_settings()
    username = (cfg.admin_username or "admin").strip()
    raw_password = (cfg.admin_password or "").strip()
    generated = False

    if not raw_password:
        raw_password = secrets.token_urlsafe(16)
        generated = True

    user = AdminUser(
        username=username,
        password_hash=hash_password(raw_password),
        is_active=True,
    )
    db.add(user)
    db.commit()

    if generated:
        cred_path = (
            cfg.sqlite_file_path.parent / ".initial_admin_password"
            if cfg.sqlite_file_path
            else Path("/data/.initial_admin_password")
        )
        try:
            cred_path.parent.mkdir(parents=True, exist_ok=True)
            cred_path.write_text(f"username={username}\npassword={raw_password}\n", encoding="utf-8")
            os.chmod(cred_path, 0o600)
            logger.warning(
                "No ADMIN_PASSWORD configured. Generated random admin credentials saved to %s (mode 600). "
                "Username: %s",
                cred_path,
                username,
            )
        except OSError as exc:
            logger.warning(
                "No ADMIN_PASSWORD configured and could not write credentials file (%s). "
                "Username: %s | Initial Password: %s",
                exc,
                username,
                raw_password,
            )
    else:
        logger.info("Initialized administrator account '%s' with Argon2 hash.", username)


def authenticate_user(db: Session, username: str, password: str) -> Optional[AdminUser]:
    stmt = select(AdminUser).where(AdminUser.username == username.strip())
    user = db.execute(stmt).scalar_one_or_none()
    if not user or not user.is_active:
        return None
    if not verify_password(password, user.password_hash):
        return None

    if _ph.check_needs_rehash(user.password_hash):
        user.password_hash = hash_password(password)
    user.last_login_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user)
    return user


def create_session(
    db: Session,
    user: AdminUser,
    user_agent: str | None = None,
    ip_address: str | None = None,
) -> tuple[str, datetime]:
    cfg = get_settings()
    raw_token = secrets.token_urlsafe(48)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=cfg.session_expire_hours)

    session_row = AuthSession(
        token_hash=_hash_token(raw_token),
        user_id=user.id,
        expires_at=expires_at,
        user_agent=(user_agent or "")[:255] or None,
        ip_address=(ip_address or "")[:64] or None,
    )
    db.add(session_row)
    db.commit()
    return raw_token, expires_at


def revoke_session(db: Session, raw_token: str | None) -> None:
    if not raw_token:
        return
    token_hash = _hash_token(raw_token)
    db.execute(delete(AuthSession).where(AuthSession.token_hash == token_hash))
    db.commit()


def purge_expired_sessions(db: Session) -> int:
    now = datetime.now(timezone.utc)
    result = db.execute(delete(AuthSession).where(AuthSession.expires_at < now))
    db.commit()
    return result.rowcount or 0


def extract_session_token(request: Request) -> Optional[str]:
    cfg = get_settings()
    cookie_token = request.cookies.get(cfg.session_cookie_name)
    if cookie_token:
        return cookie_token
    auth_header = request.headers.get("Authorization", "")
    if auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip() or None
    return None


def get_current_user(request: Request, db: Session = Depends(get_db)) -> AdminUser:
    raw_token = extract_session_token(request)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
        )

    token_hash = _hash_token(raw_token)
    stmt = select(AuthSession).where(AuthSession.token_hash == token_hash)
    session_row = db.execute(stmt).scalar_one_or_none()
    if session_row is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session",
        )

    now = datetime.now(timezone.utc)
    if _ensure_utc(session_row.expires_at) <= now:
        db.delete(session_row)
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired",
        )

    user = db.get(AdminUser, session_row.user_id)
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User inactive or not found",
        )
    return user
