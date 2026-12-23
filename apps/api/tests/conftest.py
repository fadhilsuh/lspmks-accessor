"""Test harness: real PostgreSQL, one rolled-back transaction per test.

Every session the code under test opens (``get_db``, jobs, seed) joins the test's
connection through a SAVEPOINT, so its commits never reach the database.
"""

import os
from collections.abc import AsyncIterator, Awaitable, Callable, Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path

import httpx
import pytest
import time_machine
from alembic import command
from alembic.config import Config
from helpers import session_cookie
from sqlalchemy import make_url, select
from sqlalchemy.ext.asyncio import (
    AsyncConnection,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import NullPool

from app.core import db as core_db
from app.core.identity import AuthSession, User
from app.core.mailer import reset_outbox
from app.core.security import hash_token, new_token
from app.core.settings import settings
from app.main import app
from app.seed import seed_demo

# Every test starts at this moment. Always pass UTC to the clock: time-machine also sets
# the process time zone from the destination's tzinfo, and prod/CI run in UTC.
# Postgres now() (server defaults) still reads the real clock, so keep this in the past.
TEST_NOW = datetime(2026, 1, 14, 3, 0, tzinfo=UTC)

# The app database's sibling: same server, name + "_test" (created by docker/initdb).
_app_url = make_url(settings.database_url)
TEST_DATABASE_URL = os.environ.get("APP_TEST_DATABASE_URL") or _app_url.set(
    database=f"{_app_url.database}_test"
).render_as_string(hide_password=False)
# NullPool: each test runs on its own event loop, pooled connections must not outlive it.
engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


@pytest.fixture(autouse=True)
def clock(time_machine: time_machine.TimeMachineFixture) -> time_machine.TimeMachineFixture:
    """Simulated clock; a test that needs another moment calls ``clock.move_to(...)``."""
    time_machine.move_to(TEST_NOW)  # ticks by default: time still advances from here
    return time_machine


@pytest.fixture(autouse=True)
def console_mail(monkeypatch: pytest.MonkeyPatch) -> None:
    # A developer .env with APP_MAIL_PROVIDER=resend must never make tests send real email.
    monkeypatch.setattr(settings, "mail_provider", "console")
    reset_outbox()


@pytest.fixture(autouse=True)
def no_llm(monkeypatch: pytest.MonkeyPatch) -> None:
    # A developer .env with APP_OPENAI_API_KEY must never make tests call OpenAI.
    monkeypatch.setattr(settings, "openai_api_key", None)


@pytest.fixture(scope="session")
def migrated() -> Iterator[None]:
    """``alembic upgrade head`` once per run."""
    config = Config()  # no ini file: env.py then skips fileConfig, which would mute loggers
    config.set_main_option("script_location", str(Path(__file__).parents[1] / "alembic"))
    saved = settings.database_url
    settings.database_url = TEST_DATABASE_URL  # env.py reads it
    try:
        command.upgrade(config, "head")
    finally:
        settings.database_url = saved
    yield


@pytest.fixture
async def conn(migrated: None) -> AsyncIterator[AsyncConnection]:
    async with engine.connect() as connection:
        transaction = await connection.begin()
        try:
            yield connection
        finally:
            await transaction.rollback()


@pytest.fixture
def sessions(
    conn: AsyncConnection, monkeypatch: pytest.MonkeyPatch
) -> async_sessionmaker[AsyncSession]:
    """Session factory on the test connection; also replaces the app's ``SessionLocal``."""
    factory = async_sessionmaker(
        bind=conn,
        join_transaction_mode="create_savepoint",
        sync_session_class=core_db.TenantSession,
        expire_on_commit=False,
    )
    monkeypatch.setattr(core_db, "SessionLocal", factory)
    return factory


@pytest.fixture
async def db(sessions: async_sessionmaker[AsyncSession]) -> AsyncIterator[AsyncSession]:
    """A session with the demo company seeded and its tenant bound."""
    async with sessions() as session:
        await seed_demo(session)
        await session.commit()
        yield session


@pytest.fixture
async def client(db: AsyncSession) -> AsyncIterator[httpx.AsyncClient]:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as http:
        yield http


@pytest.fixture
def login_headers(db: AsyncSession) -> Callable[[str], Awaitable[dict[str, str]]]:
    """``await login_headers(email)`` -> cookie headers for a fresh session (no password check)."""

    async def login(email: str) -> dict[str, str]:
        user_id = await db.scalar(select(User.id).where(User.email == email))
        token = new_token()
        db.add(
            AuthSession(
                token_hash=hash_token(token),
                user_id=user_id,
                expires_at=datetime.now(UTC) + timedelta(hours=12),
            )
        )
        await db.commit()
        return session_cookie(token)

    return login
