from fastapi import APIRouter

from app.core.auth import Admin
from app.core.db import DB
from app.modules.prompts import service
from app.modules.prompts.models import PromptKey
from app.modules.prompts.schemas import PromptSettingIn, PromptSettingListOut, PromptSettingOut

router = APIRouter(tags=["prompts"])


@router.get("/prompt-settings")
async def list_prompt_settings(db: DB, _: Admin) -> PromptSettingListOut:
    return PromptSettingListOut(items=await service.list_settings(db))


@router.get("/prompt-settings/{key}")
async def get_prompt_setting(db: DB, _: Admin, key: PromptKey) -> PromptSettingOut:
    return await service.setting_out(db, key)


@router.put("/prompt-settings/{key}")
async def update_prompt_setting(
    db: DB, user: Admin, key: PromptKey, payload: PromptSettingIn
) -> PromptSettingOut:
    return await service.update_setting(db, user, key, payload.instructions)


@router.post("/prompt-settings/{key}/reset")
async def reset_prompt_setting(db: DB, user: Admin, key: PromptKey) -> PromptSettingOut:
    return await service.reset_setting(db, user, key)
