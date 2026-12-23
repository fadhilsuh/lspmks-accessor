from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.activity.models import ActivityLog
from app.modules.activity.schemas import ActivityOut
from app.modules.candidates.models import AssessorMatch, Candidate, Lead
from app.modules.candidates.service import candidates_out
from app.modules.dashboard.schemas import (
    ActivityEntryOut,
    DashboardInsightsOut,
    DashboardMetricsOut,
    DashboardOut,
)
from app.modules.messaging.models import Communication

RECENT = 6
ACTIVITY_LIMIT = 500


async def dashboard(db: AsyncSession) -> DashboardOut:
    candidates = (await db.scalars(select(Candidate).order_by(Candidate.id))).all()
    leads = (await db.scalars(select(Lead))).all()
    matched = await db.scalar(select(func.count(func.distinct(AssessorMatch.candidate_id))))
    whatsapp = await db.scalar(
        select(func.count(Communication.id)).where(Communication.channel == "whatsapp")
    )
    contacted = await db.scalar(select(func.count(func.distinct(Communication.candidate_id))))
    waiting = ("new", "ai_qualified", "sent_to_marketing")
    return DashboardOut(
        metrics=DashboardMetricsOut(
            screened=sum(c.screening_status != "pending" for c in candidates),
            eligible=sum(c.screening_status == "eligible" for c in candidates),
            matched=matched or 0,
            leads=len(leads),
            whatsapp=whatsapp or 0,
            contacted=contacted or 0,
        ),
        insights=DashboardInsightsOut(
            high_potential=sum(
                c.intelligence.get("lead", {}).get("potential") == "high" for c in candidates
            ),
            awaiting_assessor=sum(
                c.screening_status == "eligible" and not c.assigned_assessor_id for c in candidates
            ),
            ready_for_follow_up=sum(
                lead.potential == "high" and lead.status in waiting for lead in leads
            ),
        ),
        recent=await candidates_out(db, candidates[:RECENT]),
    )


async def list_activity(db: AsyncSession) -> list[ActivityEntryOut]:
    rows = await db.execute(
        select(ActivityLog, Candidate.name)
        .outerjoin(Candidate, Candidate.id == ActivityLog.candidate_id)
        .order_by(ActivityLog.id.desc())
        .limit(ACTIVITY_LIMIT)
    )
    return [
        ActivityEntryOut(**ActivityOut.model_validate(entry).model_dump(), candidate_name=name)
        for entry, name in rows.all()
    ]
