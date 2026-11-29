import argparse
import asyncio
import os
import uuid

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import AsyncSessionLocal, engine
from app.models.user import Base, GamerProfile, User, UserStats


async def unique_username(db, requested: str) -> str:
    candidate = requested
    suffix = 1
    while (await db.execute(select(User.id).where(User.username == candidate))).scalar_one_or_none():
        candidate = f"{requested[:15]}{suffix}"
        suffix += 1
    return candidate


async def ensure_admin(email: str, username: str | None, password: str) -> None:
    normalized_email = email.strip().lower()
    requested_username = (username or normalized_email.split("@")[0]).strip()

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as db:
        result = await db.execute(select(User).where(User.email == normalized_email))
        user = result.scalar_one_or_none()

        if user:
            user.role = "admin"
            user.is_verified = True
            user.is_banned = False
            user.is_muted = False
            user.password_hash = hash_password(password)
            user.failed_login_attempts = 0
            user.locked_until = None
            await db.commit()
            print(f"Admin updated: {user.email} (@{user.username})")
            return

        final_username = await unique_username(db, requested_username)
        user = User(
            id=str(uuid.uuid4()),
            email=normalized_email,
            username=final_username,
            password_hash=hash_password(password),
            is_verified=True,
            is_banned=False,
            is_muted=False,
            role="admin",
            failed_login_attempts=0,
        )
        user.stats = UserStats()
        user.profile = GamerProfile(
            display_name=final_username,
            bio="",
            avatar_color="#22d3ee",
            favorite_map="market",
        )
        db.add(user)
        await db.commit()
        print(f"Admin created: {user.email} (@{user.username})")


def main() -> None:
    parser = argparse.ArgumentParser(description="Create or update a Boju admin account")
    parser.add_argument("--email", required=True)
    parser.add_argument("--username", default=None)
    parser.add_argument("--password", default=None)
    args = parser.parse_args()

    password = args.password or os.environ.get("ADMIN_PASSWORD")
    if not password:
        parser.error("provide --password or set ADMIN_PASSWORD")
    if len(password) < 8:
        parser.error("password must be at least 8 characters")

    asyncio.run(ensure_admin(args.email, args.username, password))


if __name__ == "__main__":
    main()
