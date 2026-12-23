import uuid
from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.auth import require_role
from app.core.db import DB
from app.core.identity import User
from app.modules.leads import service
from app.modules.leads.schemas import (
    LeadIn,
    LeadListOut,
    LeadOut,
    LeadSuggestionOut,
    LeadUpdateIn,
)

router = APIRouter(tags=["leads"])

MarketingUser = Annotated[User, Depends(require_role("owner", "admin", "marketing"))]
# Certification creates and hands over leads; marketing works them.
TeamUser = Annotated[User, Depends(require_role("owner", "admin", "certification", "marketing"))]


@router.get("/leads")
async def list_leads(db: DB, _: MarketingUser) -> LeadListOut:
    return LeadListOut(items=await service.list_leads(db))


@router.post("/leads", status_code=201)
async def create_lead(db: DB, user: TeamUser, payload: LeadIn) -> LeadOut:
    return await service.create_lead(db, user, payload)


@router.patch("/leads/{lead_id}")
async def update_lead(
    db: DB, user: MarketingUser, lead_id: uuid.UUID, payload: LeadUpdateIn
) -> LeadOut:
    return await service.update_lead(db, user, lead_id, payload)


@router.post("/candidates/{candidate_id}/lead-preview")
async def preview_lead(db: DB, _: TeamUser, candidate_id: uuid.UUID) -> LeadSuggestionOut:
    return await service.preview_lead(db, candidate_id)


@router.post("/candidates/{candidate_id}/handoff")
async def handoff_lead(db: DB, user: TeamUser, candidate_id: uuid.UUID) -> LeadOut:
    return await service.handoff_lead(db, user, candidate_id)
