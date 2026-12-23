import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.modules.candidates.models import (
    Certification,
    Channel,
    LeadPotential,
    LeadStatus,
)
from app.modules.messaging.models import ActionState, CampaignStatus, DeliveryStatus

type MessageDirection = Literal["incoming", "outgoing"]


class ActionIn(BaseModel):
    lead_id: uuid.UUID
    channel: Channel
    message: str = Field(min_length=10, max_length=5000)


class ActionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    candidate_id: uuid.UUID
    lead_id: uuid.UUID
    campaign_id: uuid.UUID | None
    channel: Channel
    recipient: str
    message: str
    state: ActionState
    approved_by: str | None
    error: str | None


class CommunicationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    lead_id: uuid.UUID
    channel: Channel
    recipient: str
    message: str
    provider: str
    status: DeliveryStatus
    sent_at: datetime


class CommunicationListOut(BaseModel):
    items: list[CommunicationOut]


class AudienceFilterIn(BaseModel):
    potential: LeadPotential | None = None
    certification: Certification | None = None
    industry: str | None = None


class CampaignIn(BaseModel):
    name: str = Field(min_length=3, max_length=200)
    channel: Channel = "whatsapp"
    audience_filter: AudienceFilterIn


class RecipientOut(BaseModel):
    lead_id: uuid.UUID
    name: str
    company: str
    program: str
    message: str


class AudienceOut(BaseModel):
    items: list[RecipientOut]


class CampaignOut(BaseModel):
    id: uuid.UUID
    name: str
    channel: Channel
    status: CampaignStatus
    created_at: datetime
    actions: list[ActionOut]


class CampaignListOut(BaseModel):
    items: list[CampaignOut]


class ConversationOut(BaseModel):
    lead_id: uuid.UUID
    name: str
    company: str
    status: LeadStatus
    email: str
    phone: str
    program: str
    unread: int
    has_replied: bool
    last_message: str
    last_at: datetime
    last_channel: Channel


class ConversationListOut(BaseModel):
    items: list[ConversationOut]
    demo_mode: bool


class ThreadMessageOut(BaseModel):
    id: uuid.UUID
    direction: MessageDirection
    channel: Channel
    message: str
    created_at: datetime
    # Incoming only; outgoing messages are always delivered by the mock provider.
    unread: bool


class ThreadOut(BaseModel):
    items: list[ThreadMessageOut]


class InboxMessageIn(BaseModel):
    channel: Channel
    message: str = Field(min_length=1, max_length=5000)
    request_id: str = Field(min_length=8, max_length=100, pattern=r"^[a-zA-Z0-9_-]+$")

    @field_validator("message")
    @classmethod
    def not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Pesan tidak boleh kosong")
        return value.strip()


class InboxReadIn(BaseModel):
    up_to_id: uuid.UUID


class InboxReadOut(BaseModel):
    read: int


class IncomingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    lead_id: uuid.UUID
    channel: Channel
    message: str
