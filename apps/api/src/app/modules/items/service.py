import uuid
from collections.abc import Sequence

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.identity import User
from app.modules.audit.service import audit
from app.modules.items import rules
from app.modules.items.models import Item
from app.modules.items.schemas import ItemIn, ItemUpdateIn

NOT_FOUND = "Item tidak ditemukan"


async def list_items(db: AsyncSession, *, search: str | None = None) -> Sequence[Item]:
    """Newest first. The tenant filter is added by the session (core/tenancy.py)."""
    # ponytail: every matching row, no pagination; add limit/cursor when a list gets long.
    query = select(Item).order_by(Item.created_at.desc(), Item.id.desc())
    if search:
        query = query.where(Item.title.icontains(search, autoescape=True))
    return (await db.scalars(query)).all()


async def get_item(db: AsyncSession, item_id: uuid.UUID) -> Item:
    item = await db.get(Item, item_id)
    if item is None:
        raise HTTPException(404, NOT_FOUND)
    return item


async def create_item(db: AsyncSession, user: User, payload: ItemIn) -> Item:
    item = Item(**payload.model_dump(), created_by=user.id)
    db.add(item)
    await db.flush()
    # Server defaults (created_at) are only known after a refresh.
    await db.refresh(item)
    audit(db, "item.created", user, str(item.id))
    return item


async def update_item(
    db: AsyncSession, user: User, item_id: uuid.UUID, payload: ItemUpdateIn
) -> Item:
    item = await get_item(db, item_id)
    for field, value in payload.model_dump(exclude_unset=True, exclude_none=True).items():
        setattr(item, field, value)
    await db.flush()
    await db.refresh(item)
    audit(db, "item.updated", user, str(item.id))
    return item


async def delete_item(db: AsyncSession, user: User, item_id: uuid.UUID) -> None:
    item = await get_item(db, item_id)
    if not rules.can_delete(role=user.role, is_creator=item.created_by == user.id):
        raise HTTPException(403, "Hanya pembuat item atau admin yang dapat menghapusnya")
    await db.delete(item)
    audit(db, "item.deleted", user, str(item.id))
