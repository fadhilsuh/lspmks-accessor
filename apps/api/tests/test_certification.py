"""Candidates, assessors, import and matching against the seeded demo company."""

import io
import json

import httpx
import pytest
from openpyxl import Workbook
from pydantic import SecretStr
from sqlalchemy import func, select

from app.modules.activity.models import ActivityLog
from app.modules.assessors import rules as assessor_rules
from app.modules.assessors.models import Assessor
from app.modules.candidates import ai
from app.modules.candidates.models import AssessorMatch

pytestmark = pytest.mark.anyio

API = "/api/v1"


@pytest.fixture
async def headers(login_headers):
    return await login_headers("certification@demo.test")


async def andi(client, headers):
    return (await client.get(f"{API}/candidates", headers=headers)).json()["items"][0]


async def test_demo_data_and_deterministic_scores(client, headers) -> None:
    candidates = (await client.get(f"{API}/candidates", headers=headers)).json()["items"]
    assessors = (await client.get(f"{API}/assessors", headers=headers)).json()["items"]
    assert (len(candidates), len(assessors)) == (20, 8)
    first = candidates[0]
    assert first["name"] == "Andi Pratama"
    assert first["screening_score"] == 92
    assert first["lead_score"]["score"] == 87
    assert first["matches"][0]["score"] == 94
    assert first["matches"][0]["assessor"]["name"] == "Dr. Budi Santoso"
    again = (await client.post(f"{API}/candidates/{first['id']}/match", headers=headers)).json()
    pairs = [(m["assessor_id"], m["score"]) for m in first["matches"]]
    assert pairs == [(m["assessor_id"], m["score"]) for m in again["matches"]]


async def test_new_candidate_is_screened_and_ineligible_ones_are_guarded(client, headers) -> None:
    body = {
        "name": "Test Candidate",
        "email": "test.candidate@example.com",
        "phone": "62812345678",
        "company": "Bank Test",
        "position": "Risk Intern",
        "industry": "Banking",
        "years_experience": 1,
        "education": "S1 Finance",
        "certification_selected": "CRMP",
        "cv_text": "One year of risk management internship experience.",
    }
    response = await client.post(f"{API}/candidates", headers=headers, json=body)
    assert response.status_code == 201, response.text
    created = response.json()
    assert created["screening_status"] == "not_eligible"
    assert created["matches"] == []
    assert (await client.post(f"{API}/candidates", headers=headers, json=body)).status_code == 409
    lead = await client.post(
        f"{API}/leads",
        headers=headers,
        json={"candidate_id": created["id"], "recommended_program": "Risk training"},
    )
    assert lead.status_code == 409
    assessor_id = (await andi(client, headers))["matches"][0]["assessor_id"]
    assign = await client.post(
        f"{API}/candidates/{created['id']}/assign",
        headers=headers,
        json={"assessor_id": assessor_id},
    )
    assert assign.status_code == 409


async def test_assignment_moves_one_slot_and_respects_capacity(client, db, headers) -> None:
    candidate = await andi(client, headers)
    budi = candidate["matches"][0]["assessor_id"]
    path = f"{API}/candidates/{candidate['id']}/assign"
    for _ in range(2):
        response = await client.post(path, headers=headers, json={"assessor_id": budi})
        assert response.status_code == 200
    detail = (await client.get(f"{API}/assessors/{budi}", headers=headers)).json()
    assert detail["assessor"]["current_candidates"] == 6
    assert detail["statistics"]["matched"] == 17
    other = (
        await db.scalars(select(Assessor).where(Assessor.name == "Dewi Kartika").limit(1))
    ).one()
    other.current_candidates = other.max_candidates
    await db.commit()
    full = await client.post(path, headers=headers, json={"assessor_id": str(other.id)})
    assert full.status_code == 409
    other.current_candidates = 0
    await db.commit()
    moved = await client.post(path, headers=headers, json={"assessor_id": str(other.id)})
    assert moved.json()["assessor"]["name"] == "Dewi Kartika"
    detail = (await client.get(f"{API}/assessors/{budi}", headers=headers)).json()
    assert detail["assessor"]["current_candidates"] == 5


async def test_matching_list_is_read_only_paginated_and_light(client, db, headers) -> None:
    async def snapshot():
        matches = await db.execute(select(AssessorMatch.id).order_by(AssessorMatch.id))
        return matches.all(), await db.scalar(select(func.count(ActivityLog.id)))

    before = await snapshot()
    page = (await client.get(f"{API}/matching?page_size=3", headers=headers)).json()
    assert (page["total"], len(page["items"])) == (17, 3)
    second = (await client.get(f"{API}/matching?page_size=3&page=2", headers=headers)).json()
    assert not {c["id"] for c in page["items"]} & {c["id"] for c in second["items"]}
    assert await snapshot() == before
    row = page["items"][0]
    assert row["calculated_at"] and not row["stale"]
    assert "cv_text" not in row
    assert len(row["matches"]) <= 2 and "reasoning" not in row["matches"][0]
    too_big = await client.get(f"{API}/matching?page_size=1000", headers=headers)
    assert too_big.status_code == 422
    filtered = (
        await client.get(f"{API}/matching?certification=CRMP&minimum_score=90", headers=headers)
    ).json()
    assert filtered["total"] == len(filtered["items"]) > 0
    assert all(
        c["certification_selected"] == "CRMP" and c["matches"][0]["score"] >= 90
        for c in filtered["items"]
    )


async def test_changed_assessor_inputs_flag_stale_rows(client, db, headers) -> None:
    candidate = await andi(client, headers)
    budi = candidate["matches"][0]["assessor_id"]
    await client.post(
        f"{API}/candidates/{candidate['id']}/assign", headers=headers, json={"assessor_id": budi}
    )

    async def row():
        items = (await client.get(f"{API}/matching", headers=headers)).json()["items"]
        return next(item for item in items if item["id"] == candidate["id"])

    assert (await row())["stale"]
    await client.post(f"{API}/candidates/{candidate['id']}/match", headers=headers)
    assert not (await row())["stale"]
    for assessor in (await db.scalars(select(Assessor))).all():
        assessor.active = False
    await db.commit()
    assert (await row())["stale"]
    await client.post(f"{API}/candidates/{candidate['id']}/match", headers=headers)
    refreshed = await row()
    assert refreshed["matches"] == [] and not refreshed["stale"]
    # Refreshing never changes the assignment.
    assigned = (await row())["assessor"]
    assert assigned["id"] == budi


HEADERS = assessor_rules.FIELDS
ROW = [
    "Dr. Test Wijaya",
    "test@example.com",
    "628123456789",
    "Enterprise Risk Management",
    "Banking",
    "CRMP",
    12,
    "Jakarta",
    "Available",
    10,
    True,
]


def workbook(headings, row) -> bytes:
    book = Workbook()
    book.active.append(headings)
    book.active.append(row)
    output = io.BytesIO()
    book.save(output)
    return output.getvalue()


async def upload(client, headers, name: str, data: bytes):
    return await client.post(
        f"{API}/assessor-imports", headers=headers, files={"file": (name, data)}
    )


async def test_xlsx_import_maps_confirms_and_cannot_replay(client, headers) -> None:
    headings = ["Assessor Name", *HEADERS[1:]]
    response = await upload(client, headers, "assessors.xlsx", workbook(headings, ROW))
    assert response.status_code == 201, response.text
    batch = response.json()
    mapping = {field: field for field in HEADERS} | {"name": "Assessor Name"}
    path = f"{API}/assessor-imports/{batch['id']}"
    checked = await client.post(f"{path}/validate", headers=headers, json={"mapping": mapping})
    assert checked.json()["valid_rows"] == 1 and checked.json()["errors"] == []
    done = await client.post(f"{path}/confirm", headers=headers, json={"mapping": mapping})
    assert done.json() == {"imported": 1}
    again = await client.post(f"{path}/confirm", headers=headers, json={"mapping": mapping})
    assert again.status_code == 409
    listed = (await client.get(f"{API}/assessors", headers=headers)).json()["items"]
    assert len(listed) == 9


async def test_invalid_rows_block_the_whole_import(client, headers) -> None:
    lines = [HEADERS, ROW, ROW, ["Bad", "not-email", *ROW[2:]]]
    data = "\n".join(",".join(f'"{value}"' for value in line) for line in lines).encode()
    batch = (await upload(client, headers, "bad.csv", data)).json()
    path = f"{API}/assessor-imports/{batch['id']}"
    result = (await client.post(f"{path}/validate", headers=headers, json={"mapping": {}})).json()
    assert (result["valid_rows"], result["duplicates"], result["invalid_rows"]) == (1, 1, 1)
    blocked = await client.post(f"{path}/confirm", headers=headers, json={"mapping": {}})
    assert blocked.status_code == 422
    listed = (await client.get(f"{API}/assessors", headers=headers)).json()["items"]
    assert len(listed) == 8
    assert (await upload(client, headers, "empty.csv", b"")).status_code == 422
    assert (await upload(client, headers, "notes.txt", b"a\nb")).status_code == 422


async def test_template_downloads_as_an_importable_workbook(client, headers) -> None:
    response = await client.get(f"{API}/assessor-template", headers=headers)
    assert response.status_code == 200
    rows = assessor_rules.parse_file("template.xlsx", response.content)
    valid, errors, _ = assessor_rules.validate_rows(rows, {}, [])
    assert len(valid) == 1 and errors == []


async def test_openai_failure_keeps_the_deterministic_text(client, headers, monkeypatch) -> None:
    async def unavailable(*args, **kwargs):
        raise httpx.ConnectError("offline")

    class Offline(httpx.AsyncClient):
        post = unavailable

    monkeypatch.setattr(ai.settings, "openai_api_key", SecretStr("test-key"))
    monkeypatch.setattr(ai.httpx, "AsyncClient", Offline)
    text, engine = await ai.narrative("penjelasan")
    assert (text, engine) == ("penjelasan", ai.FALLBACK)


async def test_llm_scores_assessor_fit_and_keeps_capacity_facts(
    client, headers, monkeypatch
) -> None:
    candidate = await andi(client, headers)
    before = {m["assessor_id"]: m for m in candidate["matches"]}
    sent = []

    async def reply(system, user, **options):
        sent.append(user)
        matches = [
            {
                "ref": item["ref"],
                "specialization_score": 1,
                "industry_score": 2,
                "certification_score": 3,
                "experience_score": 4,
                "reasoning": "Alasan dari model",
            }
            for item in json.loads(user)["assessors"]
        ]
        return json.dumps({"matches": matches})

    monkeypatch.setattr(ai.settings, "openai_api_key", SecretStr("test-key"))
    monkeypatch.setattr(ai, "_complete", reply)
    path = f"{API}/candidates/{candidate['id']}/match"
    matches = (await client.post(path, headers=headers)).json()["matches"]
    assert matches and candidate["name"] not in sent[0]
    for match in matches:
        old = before[match["assessor_id"]]
        assert match["reasoning"] == "Alasan dari model"
        assert match["capacity_score"] == old["capacity_score"]
        assert match["score"] == 10 + old["availability_score"] + old["capacity_score"]


@pytest.mark.parametrize("answer", [None, "not json", '{"matches": []}'])
async def test_unusable_llm_reply_falls_back_to_rules(client, headers, monkeypatch, answer) -> None:
    candidate = await andi(client, headers)

    async def reply(system, user, **options):
        return answer

    monkeypatch.setattr(ai.settings, "openai_api_key", SecretStr("test-key"))
    monkeypatch.setattr(ai, "_complete", reply)
    path = f"{API}/candidates/{candidate['id']}/match"
    matches = (await client.post(path, headers=headers)).json()["matches"]
    assert [m["score"] for m in matches] == [m["score"] for m in candidate["matches"]]
