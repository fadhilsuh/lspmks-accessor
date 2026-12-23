"""Health checks, the demo seed and the scheduled jobs."""

from datetime import UTC, datetime, timedelta

import httpx
import pytest
from conftest import engine as test_engine
from helpers import count
from sqlalchemy.ext.asyncio import create_async_engine

from app import main, seed
from app.core import db as core_db
from app.core.identity import AuthSession, Tenant
from app.core.settings import settings
from app.jobs import cleanup
from app.main import app

pytestmark = pytest.mark.anyio


async def test_readiness_follows_the_database(monkeypatch: pytest.MonkeyPatch) -> None:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as http:
        assert (await http.get("/health/live")).status_code == 200
        monkeypatch.setattr(core_db, "engine", test_engine)
        assert (await http.get("/health/ready")).json() == {"status": "ready"}
        down = create_async_engine("postgresql+psycopg://nobody:wrong@127.0.0.1:1/none")
        monkeypatch.setattr(core_db, "engine", down)
        monkeypatch.setattr(main, "READY_TIMEOUT_SECONDS", 0.2)
        assert (await http.get("/health/ready")).status_code == 503
        await down.dispose()


async def test_seed_is_refused_in_production(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "env", "production")
    with pytest.raises(SystemExit, match="production"):
        await seed.run(if_empty=True)


async def test_seed_if_empty_skips_a_seeded_database(db) -> None:
    assert await seed.run(if_empty=True) is False
    assert await count(db, Tenant, cross_tenant=True) == 1


async def test_cleanup_deletes_only_expired_sessions(db, login_headers) -> None:
    await login_headers("certification@demo.test")
    assert await cleanup(datetime.now(UTC)) is True
    assert await count(db, AuthSession) == 1
    assert await cleanup(datetime.now(UTC) + timedelta(hours=13)) is True
    assert await count(db, AuthSession) == 0
