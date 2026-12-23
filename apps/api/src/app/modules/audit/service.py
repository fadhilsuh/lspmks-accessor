from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.identity import User
from app.modules.audit.models import AuditLog

PAGE_SIZE = 200


def audit(db: AsyncSession, action: str, actor: User, target: str) -> None:
    """Record ``action`` in the current transaction: it is kept only if the request commits."""
    db.add(AuditLog(action=action, actor_id=actor.id, target=target))


async def list_audit_logs(db: AsyncSession) -> Sequence[AuditLog]:
    """Newest first; ``at`` is the transaction time, so the uuid7 id breaks ties."""
    # ponytail: fixed page of the newest entries; add cursor pagination when someone needs more.
    found = await db.scalars(
        select(AuditLog).order_by(AuditLog.at.desc(), AuditLog.id.desc()).limit(PAGE_SIZE)
    )
    return found.all()
