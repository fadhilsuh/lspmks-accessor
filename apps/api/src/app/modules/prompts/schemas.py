from datetime import datetime

from pydantic import BaseModel, Field

from app.modules.prompts.models import PromptKey
from app.modules.prompts.rules import MAX_INSTRUCTIONS, MIN_INSTRUCTIONS


class PromptSettingOut(BaseModel):
    key: PromptKey
    title: str
    instructions: str
    default_instructions: str
    is_default: bool
    updated_at: datetime | None
    updated_by_name: str


class PromptSettingListOut(BaseModel):
    items: list[PromptSettingOut]


class PromptSettingIn(BaseModel):
    instructions: str = Field(min_length=MIN_INSTRUCTIONS, max_length=MAX_INSTRUCTIONS)
