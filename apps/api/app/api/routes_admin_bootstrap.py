import hmac
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Security
from fastapi.security import APIKeyHeader
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import hash_password
from app.db.session import get_db
from app.models.user import USERNAME_RE, GamerProfile, RefreshToken, User, UserStats
from app.schemas.admin import AdminBootstrapRequest, AdminBootstrapResponse

router = APIRouter(tags=["admin"])

bootstrap_secret_header = APIKeyHeader(name="X-Admin-Bootstrap-Secret", auto_error=False)


async def verify_bootstrap_secret(secret: str | None = Security(bootstrap_secret_header)) -> None:
    if not settings.admin_bootstrap_secret:
        raise HTTPException(status_code=503, detail="Admin bootstrap is not configured.")
    if not secret or not hmac.compare_digest(secret, settings.admin_bootstrap_secret):
        raise HTTPException(status_code=403, detail="Invalid admin bootstrap secret.")


async def unique_username(
    db: AsyncSession,
    requested: str,
    current_user_id: str | None = None,
) -> str:
    candidate = requested
    suffix = 1

    while True:
        query = select(User.id).where(User.username == candidate)
        if current_user_id:
            query = query.where(User.id != current_user_id)
        if (await db.execute(query)).scalar_one_or_none() is None:
            return candidate
        candidate = f"{requested[:15]}{suffix}"
        suffix += 1


def apply_admin(user: User, email: str, username: str, password: str) -> None:
    user.email = email
    user.username = username
    user.password_hash = hash_password(password)
    user.is_verified = True
    user.is_banned = False
    user.is_muted = False
    user.role = "admin"
    user.failed_login_attempts = 0
    user.locked_until = None


@router.post("/admin/bootstrap", response_model=AdminBootstrapResponse)
async def bootstrap_admin(
    payload: AdminBootstrapRequest,
    db: AsyncSession = Depends(get_db),
    _: None = Depends(verify_bootstrap_secret),
):
    email = str(payload.email).strip().lower()
    requested_username = payload.username.strip()

    if not USERNAME_RE.fullmatch(requested_username):
        raise HTTPException(
            status_code=400,
            detail="Username must be 3-20 letters, numbers, or underscores.",
        )

    previous_email = str(payload.current_email).strip().lower() if payload.current_email else None
    user = None

    if previous_email and previous_email != email:
        result = await db.execute(select(User).where(User.email == previous_email))
        user = result.scalar_one_or_none()
        if not user:
            raise HTTPException(status_code=404, detail="Current admin email was not found.")

        conflict = await db.execute(
            select(User.id).where(User.email == email, User.id != user.id)
        )
        if conflict.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="An account with that email already exists.")
    else:
        result = await db.execute(select(User).where(User.email == email))
        user = result.scalar_one_or_none()

    username = await unique_username(db, requested_username, user.id if user else None)

    if user:
        apply_admin(user, email, username, payload.password)
        tokens = await db.execute(
            select(RefreshToken).where(
                RefreshToken.user_id == user.id,
                RefreshToken.revoked_at.is_(None),
            )
        )
        for token in tokens.scalars().all():
            token.revoked_at = datetime.now(timezone.utc)
        action = "updated"
    else:
        user = User(
            id=str(uuid.uuid4()),
            email=email,
            username=username,
            password_hash=hash_password(payload.password),
            is_verified=True,
            role="admin",
            failed_login_attempts=0,
        )
        user.stats = UserStats()
        user.profile = GamerProfile(
            display_name=username,
            bio="",
            avatar_color="#22d3ee",
            favorite_map="market",
        )
        db.add(user)
        action = "created"

    await db.commit()
    return AdminBootstrapResponse(
        message=f"Admin {action}: {email}",
        email=email,
        username=username,
    )
