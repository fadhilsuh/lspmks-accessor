import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.core.identity import UserRole, UserStatus


class UserOut(BaseModel):
    """The user columns that are safe to send; password_hash and tenant_id never are."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    email: str
    role: UserRole
    status: UserStatus
    created_at: datetime


class MemberListOut(BaseModel):
    items: list[UserOut]


class MemberUpdateIn(BaseModel):
    role: UserRole | None = None
    status: UserStatus | None = None


class InviteIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=5, max_length=150)
    role: UserRole = "certification"


type InviteEmailStatus = Literal["sent", "failed"]


class InviteOut(BaseModel):
    email: str
    expires_at: datetime
    # Shown to the inviter so the link can be shared by hand when the email fails.
    invite_url: str
    email_status: InviteEmailStatus
