import pytest
from pydantic import SecretStr
from sqlalchemy import func, select

from app import admin
from app.core.identity import User
from app.core.settings import settings

pytestmark = pytest.mark.anyio


async def test_default_admin_is_created_once_and_can_sign_in(client, db, monkeypatch) -> None:
    monkeypatch.setattr(settings, "admin_email", None)
    assert "unset" in await admin.run()

    monkeypatch.setattr(settings, "admin_email", "Boss@example.com")
    monkeypatch.setattr(settings, "admin_password", SecretStr("Rahasia123"))
    assert await admin.run() == "Default admin created."
    monkeypatch.setattr(settings, "admin_password", SecretStr("Berbeda456"))
    assert "already exists" in await admin.run()

    count = select(func.count(User.id)).where(User.email == "boss@example.com")
    assert await db.scalar(count.execution_options(cross_tenant=True)) == 1
    login = {"email": "boss@example.com", "password": "Rahasia123"}
    response = await client.post("/api/v1/auth/login", json=login)
    assert response.status_code == 200, response.text
    assert response.json()["user"]["role"] == "owner"


@pytest.mark.parametrize("password", ["short", "tanpaangka"])
async def test_a_rejected_password_is_reported_without_raising(db, monkeypatch, password) -> None:
    monkeypatch.setattr(settings, "admin_email", "boss@example.com")
    monkeypatch.setattr(settings, "admin_password", SecretStr(password))
    message = await admin.run()
    assert message.startswith("No default admin") and password not in message
