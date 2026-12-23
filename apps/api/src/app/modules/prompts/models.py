import uuid
from datetime import datetime
from typing import Literal

from sqlalchemy import ForeignKey, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, one_of
from app.core.tenancy import TenantScoped

type PromptKey = Literal["cv_comparison", "assessor_fit", "screening_explanation"]


class PromptSetting(TenantScoped, Base):
    """Tenant override of one AI instruction set. Missing rows mean the shipped default."""

    __tablename__ = "prompt_settings"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid7)
    key: Mapped[PromptKey]
    instructions: Mapped[str]
    updated_by_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())

    __table_args__ = (
        UniqueConstraint("tenant_id", "key"),
        one_of("key", PromptKey),
    )
