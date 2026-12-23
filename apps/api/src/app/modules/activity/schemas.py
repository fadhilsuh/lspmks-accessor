import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict

from app.modules.activity.models import ActivityAction, ActivitySource, ActivityStatus


class ActivityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    candidate_id: uuid.UUID | None
    action: ActivityAction
    source: ActivitySource
    actor_name: str
    status: ActivityStatus
    details: dict[str, Any]
    created_at: datetime
