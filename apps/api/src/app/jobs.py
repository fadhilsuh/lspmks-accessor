"""Scheduled jobs: ``python -m app.jobs cleanup``.

Schedule it daily with whatever the platform offers (cron, a scheduled container run,
Dokploy Schedule, GitHub Actions ``schedule``). Idempotent; a failure exits non-zero.
"""

import argparse
import asyncio
import logging
from datetime import UTC, datetime

from sqlalchemy import delete, or_

from app.core import db as core_db
from app.core.identity import AuthSession
from app.modules.auth.models import LoginAttempt, PasswordReset
from app.modules.auth.service import LOGIN_ATTEMPT_WINDOW

logger = logging.getLogger("app.jobs")


async def cleanup(now: datetime) -> bool:
    """Delete expired sessions, spent password resets and login attempts out of the window."""
    statements = {
        "sessions": delete(AuthSession).where(AuthSession.expires_at <= now),
        "password_resets": delete(PasswordReset).where(
            or_(PasswordReset.expires_at <= now, PasswordReset.used_at.is_not(None))
        ),
        "login_attempts": delete(LoginAttempt).where(
            LoginAttempt.attempted_at < now - LOGIN_ATTEMPT_WINDOW
        ),
    }
    async with core_db.SessionLocal() as session:
        for table, statement in statements.items():
            result = await session.execute(statement.execution_options(cross_tenant=True))
            logger.info("cleanup %s deleted=%d", table, getattr(result, "rowcount", 0))
        await session.commit()
    return True


JOBS = {"cleanup": cleanup}


async def _run(name: str) -> bool:
    try:
        return await JOBS[name](datetime.now(UTC))
    finally:
        await core_db.engine.dispose()


def main() -> None:
    logging.basicConfig(level=logging.INFO)
    parser = argparse.ArgumentParser(description="Run a scheduled job.")
    parser.add_argument("job", choices=sorted(JOBS))
    name = parser.parse_args().job
    try:
        ok = asyncio.run(_run(name))
    except Exception:
        logger.exception("%s failed", name)
        ok = False
    raise SystemExit(0 if ok else 1)


if __name__ == "__main__":
    main()
