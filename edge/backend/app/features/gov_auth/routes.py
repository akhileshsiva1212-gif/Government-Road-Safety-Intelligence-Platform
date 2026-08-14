"""GRSIP auth routes — login, current-user profile, audit-logged."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel

from app.db.database import SessionLocal
from app.db.gov_models import GovAuditLog, GovDepartment, GovUser
from app.features.gov_auth.service import (
    ROLE_LABELS,
    create_access_token,
    get_current_user,
    verify_password,
)

router = APIRouter(prefix="/gov/auth", tags=["gov-auth"])


class LoginRequest(BaseModel):
    username: str
    password: str


class UserProfile(BaseModel):
    id: str
    username: str
    full_name: str
    role: str
    role_label: str
    designation: str
    department: str
    email: str


class LoginResponse(BaseModel):
    token: str
    user: UserProfile


def _profile(user: GovUser) -> UserProfile:
    department = ""
    if user.department_id:
        with SessionLocal() as session:
            dept = session.get(GovDepartment, user.department_id)
            department = dept.name if dept else ""
    return UserProfile(
        id=user.id,
        username=user.username,
        full_name=user.full_name,
        role=user.role,
        role_label=ROLE_LABELS.get(user.role, user.role),
        designation=user.designation,
        department=department,
        email=user.email,
    )


@router.post("/login", response_model=LoginResponse)
def login(body: LoginRequest, request: Request) -> LoginResponse:
    """Authenticate an officer and issue a JWT session token."""
    with SessionLocal() as session:
        user = session.query(GovUser).filter(GovUser.username == body.username.strip().lower()).first()
        if user is None or not verify_password(body.password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials. Please verify your username and password.",
            )
        if user.status != "active":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account disabled.")
        user.last_login_at = datetime.now(timezone.utc)
        session.add(
            GovAuditLog(
                user_id=user.id,
                username=user.username,
                action="login",
                resource="gov/auth",
                detail=f"Signed in as {ROLE_LABELS.get(user.role, user.role)}",
                ip=request.client.host if request.client else "",
            )
        )
        session.commit()
        session.refresh(user)
    return LoginResponse(token=create_access_token(user), user=_profile(user))


@router.get("/me", response_model=UserProfile)
def me(user: GovUser = Depends(get_current_user)) -> UserProfile:
    """Return the authenticated officer's profile."""
    return _profile(user)
