from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.auth import require_role
from app.core.db import DB
from app.core.identity import User
from app.core.settings import settings
from app.modules.candidates.ai import ASSISTED, DETERMINISTIC
from app.modules.dashboard import service
from app.modules.dashboard.schemas import ActivityListOut, DashboardOut, WorkspaceOut

router = APIRouter(tags=["dashboard"])

TeamUser = Annotated[User, Depends(require_role("owner", "admin", "certification", "marketing"))]


@router.get("/dashboard")
async def get_dashboard(db: DB, _: TeamUser) -> DashboardOut:
    return await service.dashboard(db)


@router.get("/activity")
async def list_activity(db: DB, _: TeamUser) -> ActivityListOut:
    return ActivityListOut(items=await service.list_activity(db))


@router.get("/workspace")
async def get_workspace(_: TeamUser) -> WorkspaceOut:
    return WorkspaceOut(
        ai_engine=ASSISTED if settings.openai_api_key else DETERMINISTIC,
        demo_mode=settings.demo_enabled,
        provider="Pengiriman simulasi",
    )
