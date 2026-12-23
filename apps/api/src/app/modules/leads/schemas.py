import uuid

from pydantic import BaseModel, Field

from app.modules.activity.schemas import ActivityOut
from app.modules.candidates.models import Certification, Channel, LeadStatus
from app.modules.candidates.schemas import LeadRecordOut, LeadScoreOut


class LeadCandidateOut(BaseModel):
    """What marketing sees of a candidate: contact details and the summary, never the CV."""

    id: uuid.UUID
    name: str
    email: str
    phone: str
    company: str
    position: str
    industry: str
    certification_selected: Certification
    summary: str


class LeadOut(LeadRecordOut):
    candidate: LeadCandidateOut
    last_activity: ActivityOut | None


class LeadListOut(BaseModel):
    items: list[LeadOut]


class LeadSuggestionOut(LeadScoreOut):
    candidate_id: uuid.UUID
    suggested_message: str


class LeadIn(BaseModel):
    candidate_id: uuid.UUID
    recommended_program: str = Field(min_length=2, max_length=200)
    suggested_message: str = Field(default="", max_length=5000)
    channel: Channel = "whatsapp"
    send_to_marketing: bool = False


class LeadUpdateIn(BaseModel):
    status: LeadStatus | None = None
    assigned_to: str | None = Field(default=None, max_length=160)
