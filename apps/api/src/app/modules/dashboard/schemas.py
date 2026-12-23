from pydantic import BaseModel

from app.modules.activity.schemas import ActivityOut
from app.modules.candidates.schemas import CandidateOut


class DashboardMetricsOut(BaseModel):
    screened: int
    eligible: int
    matched: int
    leads: int
    whatsapp: int
    contacted: int


class DashboardInsightsOut(BaseModel):
    high_potential: int
    awaiting_assessor: int
    ready_for_follow_up: int


class DashboardOut(BaseModel):
    metrics: DashboardMetricsOut
    insights: DashboardInsightsOut
    recent: list[CandidateOut]


class ActivityEntryOut(ActivityOut):
    candidate_name: str | None


class ActivityListOut(BaseModel):
    items: list[ActivityEntryOut]


class WorkspaceOut(BaseModel):
    """What the settings page shows about this deployment."""

    ai_engine: str
    demo_mode: bool
    provider: str
