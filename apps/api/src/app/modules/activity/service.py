import uuid
from collections.abc import Sequence
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.identity import User
from app.modules.activity.models import (
    ActivityAction,
    ActivityLog,
    ActivitySource,
    ActivityStatus,
)


def log(
    db: AsyncSession,
    action: ActivityAction,
    *,
    candidate_id: uuid.UUID | None = None,
    user: User | None = None,
    source: ActivitySource | None = None,
    status: ActivityStatus = "completed",
    details: dict[str, Any] | None = None,
) -> None:
    """Record ``action`` in the current transaction. ``source`` defaults to user or system."""
    db.add(
        ActivityLog(
            candidate_id=candidate_id,
            action=action,
            source=source or ("user" if user else "system"),
            actor_name=user.name if user else "",
            status=status,
            details=details or {},
        )
    )


async def latest_by_candidate(
    db: AsyncSession, candidate_ids: Sequence[uuid.UUID]
) -> dict[uuid.UUID, ActivityLog]:
    """The newest entry of each candidate."""
    found = await db.scalars(
        select(ActivityLog)
        .where(ActivityLog.candidate_id.in_(candidate_ids))
        .distinct(ActivityLog.candidate_id)
        .order_by(ActivityLog.candidate_id, ActivityLog.id.desc())
    )
    return {entry.candidate_id: entry for entry in found.all() if entry.candidate_id}
