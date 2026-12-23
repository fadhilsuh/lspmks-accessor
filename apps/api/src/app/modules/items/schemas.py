import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.modules.items.models import ItemStatus


class ItemIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    notes: str = Field(default="", max_length=5000)
    status: ItemStatus = "todo"


class ItemUpdateIn(BaseModel):
    """PATCH: only the fields sent are changed."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    notes: str | None = Field(default=None, max_length=5000)
    status: ItemStatus | None = None


class ItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    notes: str
    status: ItemStatus
    created_by: uuid.UUID
    created_at: datetime
    updated_at: datetime


class ItemCountsOut(BaseModel):
    todo: int
    doing: int
    done: int


class ItemListOut(BaseModel):
    items: list[ItemOut]
    counts: ItemCountsOut
