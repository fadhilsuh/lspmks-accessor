"""Identity models core/auth.py needs: tenants, users and login sessions."""

import uuid
from datetime import datetime
from typing import Literal

from sqlalchemy import ForeignKey, Index, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, one_of
from app.core.tenancy import TenantScoped

# `type` aliases become named enums in the OpenAPI spec (and in the generated web client).
type UserRole = Literal["owner", "admin", "certification", "marketing"]
type UserStatus = Literal["active", "suspended"]


class Tenant(Base):
    """One company. Signup creates it together with its first user, the owner."""

    __tablename__ = "tenants"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid7)
    name: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class User(TenantScoped, Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid7)
    name: Mapped[str]
    email: Mapped[str]
    role: Mapped[UserRole]
    status: Mapped[UserStatus] = mapped_column(default="active")
    password_hash: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    __table_args__ = (one_of("role", UserRole), one_of("status", UserStatus))


# An email belongs to one user in one tenant: login finds the tenant from the email.
Index("users_lower_email_key", func.lower(User.email), unique=True)


class AuthSession(TenantScoped, Base):
    """A login session. Only the token's SHA-256 is stored; the cookie holds the token."""

    __tablename__ = "sessions"

    token_hash: Mapped[str] = mapped_column(primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    expires_at: Mapped[datetime]
