import uuid
from datetime import datetime
from typing import Literal

from sqlalchemy import UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, one_of
from app.core.tenancy import TenantScoped

type AssessorAvailability = Literal["available", "limited", "unavailable"]


class Assessor(TenantScoped, Base):
    __tablename__ = "assessors"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid7)
    name: Mapped[str]
    email: Mapped[str]
    phone: Mapped[str]
    specialization: Mapped[str]
    # Comma-separated, as in the import file.
    industry_expertise: Mapped[str]
    certifications: Mapped[str]
    years_experience: Mapped[int]
    location: Mapped[str]
    availability: Mapped[AssessorAvailability] = mapped_column(default="available")
    max_candidates: Mapped[int]
    current_candidates: Mapped[int] = mapped_column(default=0)
    active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    __table_args__ = (
        UniqueConstraint("tenant_id", "email"),
        one_of("availability", AssessorAvailability),
    )


class ImportBatch(TenantScoped, Base):
    """An uploaded file, kept between preview, validation and confirmation."""

    __tablename__ = "import_batches"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid7)
    filename: Mapped[str]
    rows: Mapped[list[dict[str, str]]] = mapped_column(JSONB)
    imported: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
