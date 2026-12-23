import uuid
from datetime import datetime
from typing import Any, Literal

from sqlalchemy import ForeignKey, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, one_of
from app.core.tenancy import TenantScoped

type Certification = Literal[
    "CRMO",
    "CRMP",
    "CRMA",
    "Enterprise Risk Management",
    "Operational Risk Management",
]
type ScreeningStatus = Literal["pending", "eligible", "not_eligible"]
type LeadPotential = Literal["low", "medium", "high"]
type LeadStatus = Literal[
    "new",
    "ai_qualified",
    "sent_to_marketing",
    "contacted",
    "interested",
    "converted",
    "not_interested",
]
type Channel = Literal["whatsapp", "email"]


class Candidate(TenantScoped, Base):
    __tablename__ = "candidates"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid7)
    name: Mapped[str]
    email: Mapped[str]
    phone: Mapped[str]
    company: Mapped[str]
    position: Mapped[str]
    industry: Mapped[str]
    years_experience: Mapped[int]
    education: Mapped[str]
    certification_selected: Mapped[Certification]
    previous_training: Mapped[bool] = mapped_column(default=False)
    cv_text: Mapped[str]
    screening_status: Mapped[ScreeningStatus] = mapped_column(default="pending")
    screening_score: Mapped[int] = mapped_column(default=0)
    # {"screening": ..., "lead": ..., "matching": ..., "engine": ...}; shapes in schemas.py.
    intelligence: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    assigned_assessor_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("assessors.id"), index=True
    )
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    __table_args__ = (
        UniqueConstraint("tenant_id", "email"),
        one_of("certification_selected", Certification),
        one_of("screening_status", ScreeningStatus),
    )


class AssessorMatch(TenantScoped, Base):
    """A saved recommendation snapshot; rerun matching after capacity changes."""

    __tablename__ = "assessor_matches"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid7)
    candidate_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("candidates.id", ondelete="CASCADE"), index=True
    )
    assessor_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("assessors.id", ondelete="CASCADE"), index=True
    )
    score: Mapped[int]
    specialization_score: Mapped[int]
    industry_score: Mapped[int]
    certification_score: Mapped[int]
    experience_score: Mapped[int]
    availability_score: Mapped[int]
    capacity_score: Mapped[int]
    reasoning: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class Lead(TenantScoped, Base):
    """A candidate handed to marketing. Lives here so candidate pages can show it without a
    cycle: the leads module imports candidates, never the other way round."""

    __tablename__ = "leads"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid7)
    candidate_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("candidates.id", ondelete="CASCADE"), unique=True
    )
    score: Mapped[int]
    potential: Mapped[LeadPotential]
    recommended_program: Mapped[str]
    status: Mapped[LeadStatus] = mapped_column(default="new")
    assigned_to: Mapped[str] = mapped_column(default="", server_default="")
    suggested_message: Mapped[str] = mapped_column(default="", server_default="")
    channel: Mapped[Channel] = mapped_column(default="whatsapp")
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    __table_args__ = (
        one_of("potential", LeadPotential),
        one_of("status", LeadStatus),
        one_of("channel", Channel),
    )
