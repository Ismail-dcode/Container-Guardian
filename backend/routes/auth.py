"""Authentication endpoints for administrator login, logout, and session check."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from backend.config import get_settings
from backend.database import get_db
from backend.models import AdminUser
from backend.schemas import AuthUserResponse, LoginRequest, LoginResponse
from backend.services.auth_service import (
    authenticate_user,
    create_session,
    extract_session_token,
    get_current_user,
    revoke_session,
)

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])


@router.post("/login", response_model=LoginResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> LoginResponse:
    user = authenticate_user(db, payload.username, payload.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )

    cfg = get_settings()
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("User-Agent")
    raw_token, expires_at = create_session(db, user, user_agent=user_agent, ip_address=client_ip)

    response.set_cookie(
        key=cfg.session_cookie_name,
        value=raw_token,
        httponly=True,
        secure=cfg.cookie_secure,
        samesite="lax",
        max_age=cfg.session_expire_hours * 3600,
        path="/",
    )

    return LoginResponse(
        user=AuthUserResponse(
            username=user.username,
            authenticated=True,
            last_login_at=user.last_login_at,
        ),
        expires_at=expires_at,
    )


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict[str, str]:
    cfg = get_settings()
    raw_token = extract_session_token(request)
    revoke_session(db, raw_token)
    response.delete_cookie(key=cfg.session_cookie_name, path="/")
    return {"status": "logged_out"}


@router.get("/me", response_model=AuthUserResponse)
def me(current_user: AdminUser = Depends(get_current_user)) -> AuthUserResponse:
    return AuthUserResponse(
        username=current_user.username,
        authenticated=True,
        last_login_at=current_user.last_login_at,
    )
