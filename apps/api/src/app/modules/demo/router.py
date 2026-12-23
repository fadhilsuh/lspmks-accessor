from fastapi import APIRouter
from pydantic import BaseModel

from app.core.auth import Admin
from app.core.db import DB
from app.modules.demo import service

router = APIRouter(tags=["demo"])


class DemoResetOut(BaseModel):
    ok: bool


@router.post("/demo/reset")
async def reset_demo(db: DB, user: Admin) -> DemoResetOut:
    await service.reset_demo(db, user)
    return DemoResetOut(ok=True)
