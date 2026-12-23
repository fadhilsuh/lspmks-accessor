import uuid
from datetime import datetime
from typing import Literal

from sqlalchemy import ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, one_of
from app.core.tenancy import TenantScoped

type ItemStatus = Literal["todo", "doing", "done"]


class Item(TenantScoped, Base):
    """The example domain: copy this module for a real one, then delete it."""

    __tablename__ = "items"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid7)
    title: Mapped[str]
    notes: Mapped[str] = mapped_column(default="", server_default="")
    status: Mapped[ItemStatus] = mapped_column(default="todo", server_default="todo")
    created_by: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())

    __table_args__ = (one_of("status", ItemStatus),)
