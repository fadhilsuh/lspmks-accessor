"""Leads, approvals, campaigns, inbox, demo reset, roles and tenant isolation."""

import pytest
from helpers import session_of

from app.modules.messaging import provider as providers

pytestmark = pytest.mark.anyio

API = "/api/v1"


@pytest.fixture
async def marketing(login_headers):
    return await login_headers("marketing@demo.test")


@pytest.fixture
async def admin(login_headers):
    return await login_headers("admin@demo.test")


async def andi(client, headers):
    return (await client.get(f"{API}/candidates", headers=headers)).json()["items"][0]


async def leads(client, headers):
    return (await client.get(f"{API}/leads", headers=headers)).json()["items"]


async def make_lead(client, admin, *, send=True):
    candidate = await andi(client, admin)
    response = await client.post(
        f"{API}/leads",
        headers=admin,
        json={
            "candidate_id": candidate["id"],
            "recommended_program": "Advanced Enterprise Risk Management",
            "suggested_message": "Halo Andi, apakah Anda tertarik?",
            "send_to_marketing": send,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


async def propose(client, headers, lead, channel="whatsapp"):
    response = await client.post(
        f"{API}/message-actions",
        headers=headers,
        json={"lead_id": lead["id"], "channel": channel, "message": "Halo, ini pesan lengkap."},
    )
    assert response.status_code == 201, response.text
    return response.json()


async def communications(client, headers):
    return (await client.get(f"{API}/communications", headers=headers)).json()["items"]


async def test_lead_to_delivery_needs_approval_and_delivers_once(client, admin, marketing) -> None:
    assert len(await leads(client, marketing)) == 10
    lead = await make_lead(client, admin)
    action = await propose(client, marketing, lead)
    assert action["state"] == "proposed"
    assert await communications(client, marketing) == []
    path = f"{API}/message-actions/{action['id']}/approve"
    first = await client.post(path, headers=marketing)
    assert first.json()["state"] == "completed"
    assert first.json()["approved_by"] == "marketing@demo.test"
    assert (await client.post(path, headers=marketing)).json()["state"] == "completed"
    assert len(await communications(client, marketing)) == 1
    current = next(x for x in await leads(client, marketing) if x["id"] == lead["id"])
    assert current["status"] == "contacted"
    assert current["last_activity"]["action"] == "whatsapp_sent"
    activity = (await client.get(f"{API}/activity", headers=marketing)).json()["items"]
    done = {a["action"] for a in activity if a["candidate_id"] == lead["candidate_id"]}
    assert {"cv_screened", "eligible", "lead_generated", "message_approved"} <= done


async def test_one_lead_per_candidate_and_known_statuses(client, admin, marketing) -> None:
    lead = await make_lead(client, admin)
    again = await client.post(
        f"{API}/leads",
        headers=admin,
        json={"candidate_id": lead["candidate_id"], "recommended_program": "Lagi"},
    )
    assert again.status_code == 409
    bad = await client.patch(
        f"{API}/leads/{lead['id']}", headers=marketing, json={"status": "made_up"}
    )
    assert bad.status_code == 422


async def test_certification_hands_over_a_lead(client, admin, login_headers) -> None:
    lead = await make_lead(client, admin, send=False)
    certification = await login_headers("certification@demo.test")
    path = f"{API}/candidates/{lead['candidate_id']}/handoff"
    for _ in range(2):
        response = await client.post(path, headers=certification)
        assert response.json()["status"] == "sent_to_marketing"


async def test_failed_delivery_does_not_mark_the_lead_contacted(
    client, admin, marketing, monkeypatch
) -> None:
    class Broken:
        async def send(self, *args):
            raise RuntimeError("provider unavailable")

    monkeypatch.setattr(providers, "provider", Broken())
    lead = await make_lead(client, admin)
    action = await propose(client, marketing, lead, "email")
    result = await client.post(f"{API}/message-actions/{action['id']}/approve", headers=marketing)
    assert result.json()["state"] == "failed"
    assert await communications(client, marketing) == []
    current = next(x for x in await leads(client, marketing) if x["id"] == lead["id"])
    assert current["status"] == "sent_to_marketing"


async def test_campaign_preview_review_and_send_are_separate(client, marketing) -> None:
    body = {
        "name": "Banking potensi tinggi",
        "channel": "whatsapp",
        "audience_filter": {"potential": "high", "industry": "Banking", "certification": "CRMA"},
    }
    preview = (await client.post(f"{API}/campaigns/preview", headers=marketing, json=body)).json()[
        "items"
    ]
    assert preview
    created = await client.post(f"{API}/campaigns", headers=marketing, json=body)
    assert created.status_code == 201, created.text
    campaign = created.json()
    assert [a["state"] for a in campaign["actions"]] == ["proposed"] * len(preview)
    assert await communications(client, marketing) == []
    path = f"{API}/campaigns/{campaign['id']}/send"
    for _ in range(2):
        assert (await client.post(path, headers=marketing)).json()["status"] == "completed"
    assert len(await communications(client, marketing)) == len(preview)
    empty = await client.post(
        f"{API}/campaigns",
        headers=marketing,
        json={"name": "Kosong", "audience_filter": {"industry": "Unknown"}},
    )
    assert empty.status_code == 422


async def test_inbox_read_receipts_replies_and_idempotency(client, admin, marketing) -> None:
    lead = await make_lead(client, admin)
    base = f"{API}/inbox/{lead['id']}"
    incoming = {"channel": "whatsapp", "message": "Saya tertarik.", "request_id": "incoming-001"}

    async def conversation():
        items = (await client.get(f"{API}/inbox", headers=marketing)).json()["items"]
        return next(c for c in items if c["lead_id"] == lead["id"])

    async def thread():
        return (await client.get(f"{base}/messages", headers=marketing)).json()["items"]

    first = await client.post(f"{base}/simulate-reply", headers=marketing, json=incoming)
    assert first.status_code == 201, first.text
    replay = await client.post(f"{base}/simulate-reply", headers=marketing, json=incoming)
    assert replay.json()["id"] == first.json()["id"]
    assert (await conversation())["unread"] == 1
    assert len(await thread()) == 1
    assert (await conversation())["unread"] == 1  # reading a thread does not consume it
    await client.post(
        f"{base}/simulate-reply",
        headers=marketing,
        json={**incoming, "request_id": "incoming-002", "message": "Berapa biayanya?"},
    )
    await client.post(f"{base}/read", headers=marketing, json={"up_to_id": first.json()["id"]})
    assert (await conversation())["unread"] == 1
    await client.patch(
        f"{API}/leads/{lead['id']}", headers=marketing, json={"status": "interested"}
    )
    reply = {"channel": "whatsapp", "message": "Berikut infonya.", "request_id": "reply-0001"}
    sent = (await client.post(f"{base}/reply", headers=marketing, json=reply)).json()
    assert sent["state"] == "completed"
    again = (await client.post(f"{base}/reply", headers=marketing, json=reply)).json()
    assert again["id"] == sent["id"]
    changed = await client.post(
        f"{base}/reply", headers=marketing, json={**reply, "message": "Lain"}
    )
    assert changed.status_code == 409
    messages = await thread()
    assert [m["direction"] for m in messages] == ["incoming", "incoming", "outgoing"]
    assert (await conversation())["status"] == "interested"
    blank = await client.post(f"{base}/reply", headers=marketing, json={**reply, "message": "   "})
    assert blank.status_code == 422


async def test_demo_tools_are_off_outside_demo_mode(client, admin, marketing, monkeypatch) -> None:
    from app.core.settings import settings

    lead = await make_lead(client, admin)
    monkeypatch.setattr(settings, "demo_mode", False)
    assert (await client.post(f"{API}/demo/reset", headers=admin)).status_code == 403
    reply = await client.post(
        f"{API}/inbox/{lead['id']}/simulate-reply",
        headers=marketing,
        json={"channel": "email", "message": "Halo", "request_id": "gate-00001"},
    )
    assert reply.status_code == 403


async def test_reset_restores_the_demo_dataset(client, admin, marketing) -> None:
    await make_lead(client, admin)
    assert (await client.post(f"{API}/demo/reset", headers=marketing)).status_code == 403
    response = await client.post(f"{API}/demo/reset", headers=admin)
    assert response.status_code == 200, response.text
    assert len(await leads(client, marketing)) == 10
    assert (await andi(client, admin))["lead"] is None
    activity = (await client.get(f"{API}/activity", headers=admin)).json()["items"]
    assert len(activity) == 15
    dashboard = (await client.get(f"{API}/dashboard", headers=admin)).json()
    assert dashboard["metrics"]["screened"] == 20


async def test_roles_only_reach_their_own_side(client, marketing, login_headers) -> None:
    certification = await login_headers("certification@demo.test")
    assert (await client.get(f"{API}/candidates", headers=marketing)).status_code == 403
    assert (await client.get(f"{API}/assessors", headers=marketing)).status_code == 403
    assert (await client.get(f"{API}/leads", headers=certification)).status_code == 403
    assert (await client.get(f"{API}/inbox", headers=certification)).status_code == 403
    assert (await client.post(f"{API}/demo/reset", headers=certification)).status_code == 403
    for headers in (marketing, certification):
        assert (await client.get(f"{API}/dashboard", headers=headers)).status_code == 200
    client.cookies.clear()
    assert (await client.get(f"{API}/candidates")).status_code == 401


async def test_another_company_sees_and_changes_nothing(client, admin, marketing) -> None:
    lead = await make_lead(client, admin)
    candidate = await andi(client, admin)
    signup = await client.post(
        f"{API}/auth/signup",
        json={
            "company_name": "PT Lain",
            "name": "Orang Lain",
            "email": "owner@lain.test",
            "password": "Rahasia123!",
        },
    )
    assert signup.status_code == 200, signup.text
    other = session_of(signup)
    client.cookies.clear()
    for path in ("candidates", "assessors", "leads", "campaigns", "inbox", "activity"):
        assert (await client.get(f"{API}/{path}", headers=other)).json()["items"] == [], path
    assert (await client.get(f"{API}/matching", headers=other)).json()["total"] == 0
    metrics = (await client.get(f"{API}/dashboard", headers=other)).json()["metrics"]
    assert set(metrics.values()) == {0}
    assessor = candidate["matches"][0]["assessor_id"]
    for path in (f"candidates/{candidate['id']}", f"assessors/{assessor}"):
        assert (await client.get(f"{API}/{path}", headers=other)).status_code == 404
    action = await client.post(
        f"{API}/message-actions",
        headers=other,
        json={"lead_id": lead["id"], "channel": "email", "message": "Bukan milik kami."},
    )
    assert action.status_code == 404
    # Their reset replaces their own records only.
    assert (await client.post(f"{API}/demo/reset", headers=other)).status_code == 200
    mine = next(x for x in await leads(client, marketing) if x["id"] == lead["id"])
    assert mine["status"] == "sent_to_marketing"
