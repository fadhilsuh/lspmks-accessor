from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.identity import User
from app.modules.audit.service import audit
from app.modules.prompts.models import PromptKey, PromptSetting
from app.modules.prompts.rules import DEFAULTS, KEYS, TITLES
from app.modules.prompts.schemas import PromptSettingOut


async def _row(db: AsyncSession, key: PromptKey) -> PromptSetting | None:
    return await db.scalar(select(PromptSetting).where(PromptSetting.key == key))


async def instructions_for(db: AsyncSession, key: PromptKey) -> str:
    row = await _row(db, key)
    return row.instructions if row else DEFAULTS[key]


async def setting_out(db: AsyncSession, key: PromptKey) -> PromptSettingOut:
    row = await _row(db, key)
    name = ""
    if row:
        user = await db.get(User, row.updated_by_id)
        name = user.name if user else ""
    return PromptSettingOut(
        key=key,
        title=TITLES[key],
        instructions=row.instructions if row else DEFAULTS[key],
        default_instructions=DEFAULTS[key],
        is_default=row is None,
        updated_at=row.updated_at if row else None,
        updated_by_name=name,
    )


async def list_settings(db: AsyncSession) -> list[PromptSettingOut]:
    return [await setting_out(db, key) for key in KEYS]


async def update_setting(
    db: AsyncSession, user: User, key: PromptKey, instructions: str
) -> PromptSettingOut:
    text = instructions.strip()
    row = await _row(db, key)
    if row is None:
        row = PromptSetting(key=key, instructions=text, updated_by_id=user.id)
        db.add(row)
    else:
        row.instructions = text
        row.updated_by_id = user.id
        row.updated_at = datetime.now(UTC)
    audit(db, "prompt.updated", user, key)
    await db.flush()
    return await setting_out(db, key)


async def reset_setting(db: AsyncSession, user: User, key: PromptKey) -> PromptSettingOut:
    row = await _row(db, key)
    if row is not None:
        await db.delete(row)
        audit(db, "prompt.reset", user, key)
        await db.flush()
    return await setting_out(db, key)
