import uuid
from datetime import datetime
from typing import Any, Literal

from sqlalchemy import ForeignKey, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, one_of
from app.core.tenancy import TenantScoped
from app.modules.candidates.models import Channel

type ActionState = Literal["proposed", "approved", "executing", "completed", "failed"]
type CampaignStatus = Literal["proposed", "completed", "failed"]
type DeliveryStatus = Literal["delivered"]


class Campaign(TenantScoped, Base):
    __tablename__ = "campaigns"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid7)
    name: Mapped[str]
    channel: Mapped[Channel]
    audience_filter: Mapped[dict[str, Any]] = mapped_column(JSONB)
    status: Mapped[CampaignStatus] = mapped_column(default="proposed")
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    __table_args__ = (one_of("channel", Channel), one_of("status", CampaignStatus))


class Action(TenantScoped, Base):
    """One exact message awaiting approval; approving executes the stored text."""

    __tablename__ = "message_actions"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid7)
    candidate_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("candidates.id", ondelete="CASCADE"), index=True
    )
    lead_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("leads.id", ondelete="CASCADE"), index=True
    )
    campaign_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("campaigns.id", ondelete="CASCADE"), index=True
    )
    channel: Mapped[Channel]
    recipient: Mapped[str]
    message: Mapped[str]
    state: Mapped[ActionState] = mapped_column(default="proposed")
    approved_by: Mapped[str | None]
    error: Mapped[str | None]
    # Set by the inbox, so a retried send never delivers twice.
    client_request_id: Mapped[str | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    __table_args__ = (
        UniqueConstraint("tenant_id", "client_request_id"),
        one_of("channel", Channel),
        one_of("state", ActionState),
    )


class Communication(TenantScoped, Base):
    __tablename__ = "communications"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid7)
    action_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("message_actions.id", ondelete="CASCADE"), unique=True
    )
    candidate_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("candidates.id", ondelete="CASCADE"), index=True
    )
    lead_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("leads.id", ondelete="CASCADE"), index=True
    )
    channel: Mapped[Channel]
    recipient: Mapped[str]
    message: Mapped[str]
    provider: Mapped[str]
    status: Mapped[DeliveryStatus]
    sent_at: Mapped[datetime] = mapped_column(server_default=func.now())

    __table_args__ = (one_of("channel", Channel), one_of("status", DeliveryStatus))


class IncomingMessage(TenantScoped, Base):
    __tablename__ = "incoming_messages"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid7)
    lead_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("leads.id", ondelete="CASCADE"), index=True
    )
    channel: Mapped[Channel]
    message: Mapped[str]
    read_at: Mapped[datetime | None]
    external_id: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    __table_args__ = (
        UniqueConstraint("tenant_id", "external_id"),
        one_of("channel", Channel),
    )
