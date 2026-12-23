import uuid
from datetime import datetime
from typing import Any, Literal

from sqlalchemy import ForeignKey, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, one_of
from app.core.tenancy import TenantScoped

# Codes, not sentences: the web app owns the Indonesian labels.
type ActivityAction = Literal[
    "cv_screened",
    "eligible",
    "not_eligible",
    "assessor_matched",
    "no_assessor_capacity",
    "assessor_assigned",
    "assessor_created",
    "assessor_updated",
    "assessors_imported",
    "cv_uploaded",
    "cv_deleted",
    "cv_compared",
    "lead_generated",
    "lead_updated",
    "sent_to_marketing",
    "message_proposed",
    "message_approved",
    "message_failed",
    "whatsapp_sent",
    "email_sent",
    "campaign_proposed",
    "reply_received",
]
type ActivitySource = Literal["ai", "user", "marketing", "system"]
type ActivityStatus = Literal["completed", "proposed", "approved", "delivered", "failed"]


class ActivityLog(TenantScoped, Base):
    """What happened to candidates and the workspace; team changes live in ``audit_logs``."""

    __tablename__ = "activity_logs"

    # uuid7 is monotonic, so ordering by id is ordering by creation, even within a transaction.
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid7)
    candidate_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("candidates.id", ondelete="CASCADE"), index=True
    )
    action: Mapped[ActivityAction]
    source: Mapped[ActivitySource]
    # The person behind a "user" or "marketing" entry.
    actor_name: Mapped[str] = mapped_column(default="", server_default="")
    status: Mapped[ActivityStatus]
    details: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    __table_args__ = (
        one_of("action", ActivityAction),
        one_of("source", ActivitySource),
        one_of("status", ActivityStatus),
    )
