import pytest
from helpers import user

from app.modules.members import rules

pytestmark = pytest.mark.anyio


# --- rules (pure) ------------------------------------------------------------------


def test_nobody_changes_themselves() -> None:
    assert (
        rules.update_error(actor_role="owner", is_self=True, target_role="owner", new_role=None)
        == rules.NOT_YOURSELF
    )


def test_only_an_owner_touches_owners() -> None:
    def error(actor, target, new):
        return rules.update_error(actor_role=actor, is_self=False, target_role=target, new_role=new)

    assert error("admin", "owner", None) == rules.OWNER_ONLY
    assert error("admin", "certification", "owner") == rules.OWNER_ONLY
    assert error("admin", "certification", "admin") is None
    assert error("owner", "owner", "admin") is None
    assert rules.invite_error(actor_role="admin", role="owner") == rules.OWNER_ONLY
    assert rules.invite_error(actor_role="owner", role="owner") is None


# --- API ---------------------------------------------------------------------------


async def test_every_member_sees_the_team(client, login_headers) -> None:
    response = await client.get(
        "/api/v1/members", headers=await login_headers("certification@demo.test")
    )
    assert response.status_code == 200
    emails = [m["email"] for m in response.json()["items"]]
    # Ordered by name.
    assert emails == [
        "admin@demo.test",
        "owner@demo.test",
        "marketing@demo.test",
        "certification@demo.test",
    ]
    assert "password_hash" not in response.json()["items"][0]


async def test_admin_changes_a_role_and_members_cannot(client, db, login_headers) -> None:
    member = await user(db, "certification@demo.test")
    path = f"/api/v1/members/{member.id}"
    denied = await client.patch(
        path, headers=await login_headers("certification@demo.test"), json={"role": "admin"}
    )
    assert denied.status_code == 403
    changed = await client.patch(
        path, headers=await login_headers("admin@demo.test"), json={"role": "admin"}
    )
    assert changed.json()["role"] == "admin"


async def test_suspending_a_member_ends_their_sessions(client, db, login_headers) -> None:
    member_headers = await login_headers("certification@demo.test")
    member = await user(db, "certification@demo.test")
    suspended = await client.patch(
        f"/api/v1/members/{member.id}",
        headers=await login_headers("owner@demo.test"),
        json={"status": "suspended"},
    )
    assert suspended.json()["status"] == "suspended"
    assert (await client.get("/api/v1/me", headers=member_headers)).status_code == 401


async def test_an_admin_cannot_demote_the_owner(client, db, login_headers) -> None:
    owner = await user(db, "owner@demo.test")
    response = await client.patch(
        f"/api/v1/members/{owner.id}",
        headers=await login_headers("admin@demo.test"),
        json={"role": "certification"},
    )
    assert response.status_code == 403
    assert response.json() == {"detail": rules.OWNER_ONLY}


async def test_inviting_a_taken_email_conflicts(client, login_headers) -> None:
    response = await client.post(
        "/api/v1/invites",
        headers=await login_headers("admin@demo.test"),
        json={"name": "Ganda", "email": "CERTIFICATION@demo.test", "role": "certification"},
    )
    assert response.status_code == 409
