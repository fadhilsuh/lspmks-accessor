import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, one_of
from app.core.identity import UserRole
from app.core.tenancy import TenantScoped


class Invitation(TenantScoped, Base):
    """A pending member. Lives here, not in auth: inviting checks emails against members,
    and auth (accepting) imports members, so the other way round would be a cycle."""

    __tablename__ = "invitations"

    token_hash: Mapped[str] = mapped_column(primary_key=True)
    email: Mapped[str]
    name: Mapped[str]
    role: Mapped[UserRole]
    invited_by: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    expires_at: Mapped[datetime]
    accepted_at: Mapped[datetime | None]

    __table_args__ = (one_of("role", UserRole),)
