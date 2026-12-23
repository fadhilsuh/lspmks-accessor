"""Small helpers shared by tests; ``db`` is the conftest session (demo tenant bound)."""

import httpx
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import SESSION_COOKIE
from app.core.identity import User

FRESH = {"populate_existing": True}  # read what requests wrote, not the identity map


def session_cookie(token: str) -> dict[str, str]:
    """Request headers sending ``token`` as the session cookie; wins over the client's jar."""
    return {"Cookie": f"{SESSION_COOKIE}={token}"}


def session_of(response: httpx.Response) -> dict[str, str]:
    """``session_cookie`` for the session an auth response just set."""
    return session_cookie(response.cookies[SESSION_COOKIE])


async def user(db: AsyncSession, email: str) -> User:
    found = await db.execute(select(User).where(User.email == email).execution_options(**FRESH))
    return found.scalar_one()


async def count(db: AsyncSession, model: type, *, cross_tenant: bool = False) -> int:
    query = select(func.count()).select_from(model).execution_options(cross_tenant=cross_tenant)
    return await db.scalar(query) or 0
