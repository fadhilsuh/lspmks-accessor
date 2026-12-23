import re
from datetime import timedelta

import httpx
import pytest
from helpers import count, session_cookie, session_of
from sqlalchemy import select

from app.core.auth import SESSION_COOKIE
from app.core.identity import AuthSession, Tenant
from app.core.mailer import last_email_to, outbox
from app.core.security import hash_token
from app.main import app
from app.modules.auth.models import LoginAttempt
from app.seed import DEMO_PASSWORD

pytestmark = pytest.mark.anyio


@pytest.fixture
def login(client: httpx.AsyncClient):
    async def post(email: str, password: str = DEMO_PASSWORD) -> httpx.Response:
        return await client.post("/api/v1/auth/login", json={"email": email, "password": password})

    return post


def link_token(email: str) -> str:
    message = last_email_to(email)
    assert message is not None
    found = re.search(r"token=([\w-]+)", message.body)
    assert found
    return found.group(1)


# --- signup, login, logout ---------------------------------------------------------


async def test_signup_creates_an_isolated_tenant_with_its_owner(client, db) -> None:
    response = await client.post(
        "/api/v1/auth/signup",
        json={
            "company_name": "PT Baru",
            "name": "Budi Baru",
            "email": "Budi@Baru.test",
            "password": "Rahasia123",
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["user"]["email"] == "budi@baru.test"
    assert body["user"]["role"] == "owner"
    assert body["tenant"]["name"] == "PT Baru"
    members = await client.get("/api/v1/members", headers=session_of(response))
    assert [m["email"] for m in members.json()["items"]] == ["budi@baru.test"]
    assert await count(db, Tenant, cross_tenant=True) == 2  # demo + new company


async def test_signup_rejects_a_taken_email_and_a_weak_password(client) -> None:
    base = {"company_name": "PT X", "name": "Nama X", "password": "Rahasia123"}
    taken = await client.post("/api/v1/auth/signup", json={**base, "email": "owner@demo.test"})
    assert taken.status_code == 409
    weak = {**base, "email": "x@x.test", "password": "hanyahuruf"}
    assert (await client.post("/api/v1/auth/signup", json=weak)).status_code == 422


async def test_login_sets_a_cookie_whose_token_is_stored_hashed(db, login) -> None:
    response = await login("certification@demo.test")
    assert response.status_code == 200
    token = response.cookies[SESSION_COOKIE]
    stored = await db.scalar(
        select(AuthSession.token_hash).execution_options(cross_tenant=True).limit(1)
    )
    assert stored is not None
    assert await db.get(AuthSession, token) is None
    assert await db.get(AuthSession, hash_token(token)) is not None


async def test_login_cookie_works_on_a_fresh_client(db) -> None:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as fresh:
        payload = {"email": "certification@demo.test", "password": DEMO_PASSWORD}
        assert (await fresh.post("/api/v1/auth/login", json=payload)).status_code == 200
        me = await fresh.get("/api/v1/me")
    assert me.json()["user"]["email"] == "certification@demo.test"


async def test_failed_logins_lock_the_email(db, login) -> None:
    for _ in range(5):
        wrong = await login("certification@demo.test", "salah")
        assert wrong.status_code == 401
        assert wrong.json() == {"detail": "Email atau kata sandi salah"}
    assert (await login("certification@demo.test")).status_code == 429
    assert await count(db, LoginAttempt) == 5


async def test_unknown_email_fails_like_a_wrong_password(login) -> None:
    response = await login("nobody@demo.test")
    assert response.status_code == 401
    assert response.json() == {"detail": "Email atau kata sandi salah"}


async def test_logout_ends_the_session(client, login) -> None:
    headers = session_of(await login("certification@demo.test"))
    assert (await client.post("/api/v1/auth/logout", headers=headers)).status_code == 200
    assert (await client.get("/api/v1/me", headers=headers)).status_code == 401


async def test_expired_session_is_rejected(client, login, clock) -> None:
    headers = session_of(await login("certification@demo.test"))
    clock.shift(timedelta(hours=13))
    response = await client.get("/api/v1/me", headers=headers)
    assert response.status_code == 401
    assert response.json() == {"detail": "Sesi telah berakhir. Silakan masuk kembali."}


# --- passwords ---------------------------------------------------------------------


async def test_password_reset_works_once_and_lifts_the_lockout(client, login) -> None:
    for _ in range(5):
        await login("certification@demo.test", "salah")
    sent = await client.post(
        "/api/v1/auth/forgot-password", json={"email": "certification@demo.test"}
    )
    assert sent.status_code == 200
    token = link_token("certification@demo.test")
    preview = await client.post("/api/v1/auth/reset-password/preview", json={"token": token})
    assert preview.json() == {"email": "certification@demo.test"}

    payload = {"token": token, "password": "BaruSekali1"}
    reset = await client.post("/api/v1/auth/reset-password", json=payload)
    assert reset.status_code == 200
    assert (await login("certification@demo.test", "BaruSekali1")).status_code == 200
    again = await client.post("/api/v1/auth/reset-password", json=payload)
    assert again.status_code == 410


async def test_forgot_password_for_an_unknown_email_sends_nothing(client) -> None:
    response = await client.post("/api/v1/auth/forgot-password", json={"email": "no@demo.test"})
    assert response.status_code == 200
    assert outbox == []


async def test_change_password_keeps_this_session_and_ends_the_others(client, login) -> None:
    other = session_of(await login("certification@demo.test"))
    current = session_of(await login("certification@demo.test"))
    wrong = await client.post(
        "/api/v1/auth/change-password",
        headers=current,
        json={"current_password": "salah", "new_password": "BaruSekali1"},
    )
    assert wrong.status_code == 422
    changed = await client.post(
        "/api/v1/auth/change-password",
        headers=current,
        json={"current_password": DEMO_PASSWORD, "new_password": "BaruSekali1"},
    )
    assert changed.status_code == 200
    assert (await client.get("/api/v1/me", headers=current)).status_code == 200
    assert (await client.get("/api/v1/me", headers=other)).status_code == 401


# --- invitations -------------------------------------------------------------------


async def test_an_invite_is_previewed_and_accepted_into_the_inviting_tenant(
    client, login_headers
) -> None:
    admin = await login_headers("admin@demo.test")
    invite = await client.post(
        "/api/v1/invites",
        headers=admin,
        json={"name": "Rina Baru", "email": "rina@demo.test", "role": "certification"},
    )
    assert invite.status_code == 200
    assert invite.json()["email_status"] == "sent"
    token = link_token("rina@demo.test")

    preview = await client.post("/api/v1/auth/accept-invite/preview", json={"token": token})
    assert preview.json()["company"] == "LSP MKS"
    assert preview.json()["invited_by"] == "Alex Morgan"

    accepted = await client.post(
        "/api/v1/auth/accept-invite", json={"token": token, "password": "Bergabung1"}
    )
    assert accepted.status_code == 200
    assert accepted.json()["tenant"]["name"] == "LSP MKS"
    members = await client.get("/api/v1/members", headers=session_of(accepted))
    assert "rina@demo.test" in [m["email"] for m in members.json()["items"]]

    used = await client.post("/api/v1/auth/accept-invite/preview", json={"token": token})
    assert used.status_code == 410


async def test_an_expired_or_unknown_invite_is_refused(client, login_headers, clock) -> None:
    admin = await login_headers("admin@demo.test")
    await client.post(
        "/api/v1/invites",
        headers=admin,
        json={"name": "Rina Baru", "email": "rina@demo.test", "role": "certification"},
    )
    token = link_token("rina@demo.test")
    unknown = await client.post("/api/v1/auth/accept-invite/preview", json={"token": "x"})
    assert unknown.status_code == 404
    clock.shift(timedelta(days=8))
    expired = await client.post("/api/v1/auth/accept-invite/preview", json={"token": token})
    assert expired.status_code == 410


async def test_cookie_token_is_never_the_stored_value(client, db, login_headers) -> None:
    headers = await login_headers("certification@demo.test")
    token = headers["Cookie"].split("=", 1)[1]
    assert headers == session_cookie(token)
    stored = (await db.scalars(select(AuthSession.token_hash))).all()
    assert token not in stored
