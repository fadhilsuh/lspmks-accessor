import uuid
from datetime import datetime
from typing import Literal

from sqlalchemy import ForeignKey, LargeBinary, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, one_of
from app.core.tenancy import TenantScoped

type CvOwnerKind = Literal["assessor", "candidate"]


class CvFile(TenantScoped, Base):
    """One stored CV file per assessor or candidate. The extracted text is kept beside it."""

    __tablename__ = "cv_files"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid7)
    owner_kind: Mapped[CvOwnerKind]
    owner_id: Mapped[uuid.UUID] = mapped_column(index=True)
    filename: Mapped[str]
    content_type: Mapped[str]
    size_bytes: Mapped[int]
    content: Mapped[bytes] = mapped_column(LargeBinary)
    extracted_text: Mapped[str]
    uploaded_by_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    uploaded_at: Mapped[datetime] = mapped_column(server_default=func.now())

    __table_args__ = (
        UniqueConstraint("tenant_id", "owner_kind", "owner_id"),
        one_of("owner_kind", CvOwnerKind),
    )
