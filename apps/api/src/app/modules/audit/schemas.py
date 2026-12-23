import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    at: datetime
    action: str
    actor_id: uuid.UUID
    target: str


class AuditLogListOut(BaseModel):
    items: list[AuditLogOut]
