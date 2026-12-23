import uuid

import pytest
from helpers import session_of

from app.modules.items import rules

pytestmark = pytest.mark.anyio


# --- rules (pure) ------------------------------------------------------------------


def test_count_by_status() -> None:
    counts = rules.count_by_status(["todo", "done", "todo"])
    assert counts.model_dump() == {"todo": 2, "doing": 0, "done": 1}


def test_only_the_creator_or_an_admin_deletes() -> None:
    assert rules.can_delete(role="member", is_creator=True)
    assert not rules.can_delete(role="member", is_creator=False)
    assert rules.can_delete(role="admin", is_creator=False)


# --- API ---------------------------------------------------------------------------


async def test_crud_round_trip(client, login_headers) -> None:
    headers = await login_headers("member@demo.test")
    created = await client.post(
        "/api/v1/items", headers=headers, json={"title": "Item baru", "notes": "Catatan"}
    )
    assert created.status_code == 201
    item = created.json()
    assert item["status"] == "todo"
    path = f"/api/v1/items/{item['id']}"

    updated = await client.patch(path, headers=headers, json={"status": "done"})
    assert updated.json()["status"] == "done"
    assert updated.json()["title"] == "Item baru"  # untouched by a partial update
    assert (await client.get(path, headers=headers)).json()["status"] == "done"

    assert (await client.delete(path, headers=headers)).status_code == 204
    assert (await client.get(path, headers=headers)).status_code == 404


# These tests create their own rows (no seed data), so `just new-module` copies pass as is.


@pytest.fixture
async def new_company(client) -> dict[str, str]:
    """Session headers of the owner of a fresh company, which has no items yet."""
    response = await client.post(
        "/api/v1/auth/signup",
        json={
            "company_name": "PT Lain",
            "name": "Orang Lain",
            "email": "lain@lain.test",
            "password": "Rahasia123",
        },
    )
    return session_of(response)


async def create(client, headers: dict[str, str], title: str, status: str = "todo") -> dict:
    response = await client.post(
        "/api/v1/items", headers=headers, json={"title": title, "status": status}
    )
    assert response.status_code == 201
    return response.json()


async def test_list_counts_and_filters(client, new_company) -> None:
    for title, status in [("Satu", "todo"), ("Dua", "todo"), ("Tiga", "doing"), ("Empat", "done")]:
        await create(client, new_company, title, status)
    listed = (await client.get("/api/v1/items", headers=new_company)).json()
    assert listed["counts"] == {"todo": 2, "doing": 1, "done": 1}
    assert [item["title"] for item in listed["items"]] == ["Empat", "Tiga", "Dua", "Satu"]
    todo = (await client.get("/api/v1/items?status=todo", headers=new_company)).json()
    assert {item["status"] for item in todo["items"]} == {"todo"}
    assert todo["counts"] == listed["counts"]  # the status filter leaves the counts alone
    found = (await client.get("/api/v1/items?search=TIG", headers=new_company)).json()
    assert [item["title"] for item in found["items"]] == ["Tiga"]


async def test_a_member_cannot_delete_someone_elses_item(client, login_headers) -> None:
    admins = await create(client, await login_headers("admin@demo.test"), "Milik admin")
    headers = await login_headers("member@demo.test")
    response = await client.delete(f"/api/v1/items/{admins['id']}", headers=headers)
    assert response.status_code == 403


async def test_items_stay_inside_their_tenant(client, login_headers, new_company) -> None:
    demo_item = await create(client, await login_headers("member@demo.test"), "Milik demo")
    assert (await client.get("/api/v1/items", headers=new_company)).json()["items"] == []
    headers = new_company
    path = f"/api/v1/items/{demo_item['id']}"
    assert (await client.get(path, headers=headers)).status_code == 404
    assert (await client.delete(path, headers=headers)).status_code == 404


async def test_unknown_and_malformed_ids(client, login_headers) -> None:
    headers = await login_headers("member@demo.test")
    assert (await client.get(f"/api/v1/items/{uuid.uuid7()}", headers=headers)).status_code == 404
    assert (await client.get("/api/v1/items/not-a-uuid", headers=headers)).status_code == 422


async def test_items_need_a_session(client) -> None:
    assert (await client.get("/api/v1/items")).status_code == 401
