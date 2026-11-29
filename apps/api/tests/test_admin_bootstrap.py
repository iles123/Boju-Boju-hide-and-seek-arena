import os

os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("DATABASE_URL", "sqlite+aiosqlite:///:memory:")
os.environ.setdefault("REDIS_URL", "redis://localhost:6379/0")

from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app


def test_admin_bootstrap_replaces_credentials(monkeypatch):
    monkeypatch.setattr(settings, "admin_bootstrap_secret", "bootstrap-secret")

    with TestClient(app) as client:
        denied = client.post(
            "/admin/bootstrap",
            json={
                "email": "newuserx@example.com",
                "username": "newuserx",
                "password": "NewPassword123!",
            },
        )
        assert denied.status_code == 403

        registered = client.post(
            "/auth/register",
            json={
                "email": "olduserx@example.com",
                "username": "olduserx",
                "password": "OldPassword123!",
            },
        )
        assert registered.status_code == 200

        bootstrapped = client.post(
            "/admin/bootstrap",
            headers={"X-Admin-Bootstrap-Secret": "bootstrap-secret"},
            json={
                "email": "newuserx@example.com",
                "username": "newuserx",
                "password": "NewPassword123!",
                "current_email": "olduserx@example.com",
            },
        )
        assert bootstrapped.status_code == 200
        assert bootstrapped.json()["email"] == "newuserx@example.com"
        assert bootstrapped.json()["username"] == "newuserx"

        login = client.post(
            "/auth/login",
            json={"email": "newuserx@example.com", "password": "NewPassword123!"},
        )
        assert login.status_code == 200
        assert login.json()["user"]["role"] == "admin"

        old_login = client.post(
            "/auth/login",
            json={"email": "olduserx@example.com", "password": "OldPassword123!"},
        )
        assert old_login.status_code in {401, 404}
