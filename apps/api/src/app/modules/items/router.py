import uuid

from fastapi import APIRouter

from app.core.auth import CurrentUser
from app.core.db import DB
from app.modules.items import rules, service
from app.modules.items.models import ItemStatus
from app.modules.items.schemas import ItemIn, ItemListOut, ItemOut, ItemUpdateIn

router = APIRouter(tags=["items"])


@router.get("/items")
async def list_items(
    db: DB, _: CurrentUser, search: str | None = None, status: ItemStatus | None = None
) -> ItemListOut:
    items = await service.list_items(db, search=search)
    # Counts ignore the status filter, so status tabs keep their numbers while one is open.
    return ItemListOut(
        items=[ItemOut.model_validate(item) for item in items if status in (None, item.status)],
        counts=rules.count_by_status(item.status for item in items),
    )


@router.get("/items/{item_id}")
async def get_item(db: DB, _: CurrentUser, item_id: uuid.UUID) -> ItemOut:
    return ItemOut.model_validate(await service.get_item(db, item_id))


@router.post("/items", status_code=201)
async def create_item(db: DB, user: CurrentUser, payload: ItemIn) -> ItemOut:
    return ItemOut.model_validate(await service.create_item(db, user, payload))


@router.patch("/items/{item_id}")
async def update_item(
    db: DB, user: CurrentUser, item_id: uuid.UUID, payload: ItemUpdateIn
) -> ItemOut:
    return ItemOut.model_validate(await service.update_item(db, user, item_id, payload))


@router.delete("/items/{item_id}", status_code=204)
async def delete_item(db: DB, user: CurrentUser, item_id: uuid.UUID) -> None:
    await service.delete_item(db, user, item_id)
