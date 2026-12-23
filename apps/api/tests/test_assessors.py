"""Creating a single assessor, including validation, roles and an optional CV."""

import pytest
from helpers import session_of

from app.modules.cvs import rules

pytestmark = pytest.mark.anyio

API = "/api/v1"
CV_TEXT = (
    "Risk Manager with 8 years in Banking. Experience in risk management, audit, "
    "compliance, enterprise risk and leadership."
)

NEW_ASSESSOR = {
    "name": "Dr. Surya Wijaya",
    "email": "surya.wijaya@example.com",
    "phone": "628123456789",
    "specialization": "Enterprise Risk Management",
    "industry_expertise": "Banking, Insurance",
    "certifications": "CRMP, CRMO",
    "years_experience": 15,
    "location": "Jakarta",
    "availability": "available",
    "max_candidates": 10,
    "active": True,
}


@pytest.fixture
async def headers(login_headers):
    return await login_headers("certification@demo.test")


async def test_create_assessor_happy_path(client, headers) -> None:
    response = await client.post(f"{API}/assessors", headers=headers, json=NEW_ASSESSOR)
    assert response.status_code == 201, response.text
    created = response.json()
    assert created["name"] == NEW_ASSESSOR["name"]
    assert created["email"] == NEW_ASSESSOR["email"]
    assert created["current_candidates"] == 0
    listed = (await client.get(f"{API}/assessors", headers=headers)).json()["items"]
    assert any(item["id"] == created["id"] for item in listed)
    detail = (await client.get(f"{API}/assessors/{created['id']}", headers=headers)).json()
    assert detail["assessor"]["email"] == NEW_ASSESSOR["email"]
    assert detail["cv"] is None


async def test_create_assessor_rejects_duplicate_and_invalid_capacity(client, headers) -> None:
    first = await client.post(f"{API}/assessors", headers=headers, json=NEW_ASSESSOR)
    assert first.status_code == 201, first.text
    duplicate = await client.post(f"{API}/assessors", headers=headers, json=NEW_ASSESSOR)
    assert duplicate.status_code == 409
    assert duplicate.json() == {"detail": "Asesor dengan email ini sudah ada"}
    invalid = await client.post(
        f"{API}/assessors",
        headers=headers,
        json={**NEW_ASSESSOR, "email": "lain@example.com", "max_candidates": 0},
    )
    assert invalid.status_code == 422
    messages = [error["msg"] for error in invalid.json()["detail"]]
    assert any("Kapasitas maksimum" in message for message in messages)
    missing = await client.post(f"{API}/assessors", headers=headers, json={"name": "X"})
    assert missing.status_code == 422


async def test_create_assessor_is_forbidden_for_marketing(client, login_headers) -> None:
    marketing = await login_headers("marketing@demo.test")
    denied = await client.post(f"{API}/assessors", headers=marketing, json=NEW_ASSESSOR)
    assert denied.status_code == 403
    assert denied.json() == {"detail": "Anda tidak memiliki izin untuk aksi ini"}


async def test_create_assessor_with_optional_cv(client, headers) -> None:
    created = (await client.post(f"{API}/assessors", headers=headers, json=NEW_ASSESSOR)).json()
    uploaded = await client.post(
        f"{API}/assessors/{created['id']}/cv",
        headers=headers,
        files={"file": ("surya.txt", CV_TEXT.encode(), "text/plain")},
    )
    assert uploaded.status_code == 201, uploaded.text
    assert uploaded.json()["filename"] == "surya.txt"
    assert "Risk Manager" in uploaded.json()["extracted_text"]
    detail = (await client.get(f"{API}/assessors/{created['id']}", headers=headers)).json()
    assert detail["cv"]["filename"] == "surya.txt"
    bad = await client.post(
        f"{API}/assessors/{created['id']}/cv",
        headers=headers,
        files={"file": ("cv.exe", b"not a cv file at all!!", "application/octet-stream")},
    )
    assert bad.status_code == 422
    huge = await client.post(
        f"{API}/assessors/{created['id']}/cv",
        headers=headers,
        files={"file": ("cv.txt", b"x" * (rules.MAX_BYTES + 1), "text/plain")},
    )
    assert huge.status_code == 422


async def test_another_company_cannot_see_a_created_assessor(client, headers) -> None:
    created = (await client.post(f"{API}/assessors", headers=headers, json=NEW_ASSESSOR)).json()
    signup = await client.post(
        f"{API}/auth/signup",
        json={
            "company_name": "PT Baru",
            "name": "Pemilik Baru",
            "email": "owner@baru.test",
            "password": "Rahasia123!",
        },
    )
    assert signup.status_code == 200, signup.text
    other = session_of(signup)
    client.cookies.clear()
    listed = (await client.get(f"{API}/assessors", headers=other)).json()["items"]
    assert listed == []
    missing = await client.get(f"{API}/assessors/{created['id']}", headers=other)
    assert missing.status_code == 404
    empty_create = await client.post(
        f"{API}/assessors",
        headers=other,
        json={**NEW_ASSESSOR, "email": "baru@example.com"},
    )
    assert empty_create.status_code == 201, empty_create.text
