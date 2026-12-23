"""Default admin: ``python -m app.admin`` (``just admin``), also run when the container starts.

Creates the company and its owner from ``APP_ADMIN_EMAIL`` and ``APP_ADMIN_PASSWORD``. Does
nothing when they are unset or the account exists, so an existing password is never changed.
"""

import asyncio

from fastapi import HTTPException
from pydantic import ValidationError

from app.core import db as core_db
from app.core.settings import settings
from app.modules.auth import service as auth
from app.modules.auth.schemas import SignupIn


async def run() -> str:
    """Create the default admin in its own transaction; returns what happened."""
    if not (settings.admin_email and settings.admin_password):
        return "APP_ADMIN_EMAIL or APP_ADMIN_PASSWORD is unset; no default admin."
    try:
        payload = SignupIn(
            company_name=settings.admin_company,
            name="Admin",
            email=settings.admin_email,
            password=settings.admin_password.get_secret_value(),
        )
    except ValidationError as exc:
        # Field names only: the error itself would print the password into the log.
        fields = ", ".join(str(error["loc"][0]) for error in exc.errors())
        return f"No default admin, invalid value for: {fields}."
    async with core_db.SessionLocal() as session:
        if await auth.user_by_email(session, payload.email.strip().lower()):
            return "The default admin already exists; left unchanged."
        try:
            await auth.signup(session, payload)
        except HTTPException as exc:
            return f"No default admin: {exc.detail}"
        await session.commit()
    return "Default admin created."


async def _main() -> str:
    try:
        return await run()
    finally:
        await core_db.engine.dispose()


if __name__ == "__main__":
    print(asyncio.run(_main()))
