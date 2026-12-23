import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.core.identity import UserRole
from app.modules.members.schemas import UserOut


class LoginIn(BaseModel):
    email: str
    # No min_length: a short wrong password must be a 401 that counts toward the lockout.
    password: str = Field(max_length=128)


class SignupIn(BaseModel):
    company_name: str = Field(min_length=2, max_length=120)
    name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=5, max_length=150)
    password: str = Field(min_length=8, max_length=128)


class AcceptInviteIn(BaseModel):
    token: str = Field(min_length=8, max_length=200)
    password: str = Field(min_length=8, max_length=128)
    name: str | None = Field(default=None, min_length=2, max_length=100)


class ForgotPasswordIn(BaseModel):
    email: str = Field(min_length=5, max_length=150)


class ResetPasswordIn(BaseModel):
    token: str = Field(min_length=8, max_length=200)
    password: str = Field(min_length=8, max_length=128)


class TokenIn(BaseModel):
    """An invite or reset token to preview. No min_length: a cut-off link must 404, not 422."""

    token: str = Field(max_length=200)


class ChangePasswordIn(BaseModel):
    # Only checked against the hash, not the policy: a short current password is just wrong.
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class TenantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str


class MeOut(BaseModel):
    user: UserOut
    tenant: TenantOut


class InvitePreviewOut(BaseModel):
    email: str
    name: str
    company: str
    role: UserRole
    invited_by: str | None
    expires_at: datetime


class ResetPreviewOut(BaseModel):
    email: str


class OkOut(BaseModel):
    ok: bool
