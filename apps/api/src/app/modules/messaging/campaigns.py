"""Campaigns snapshot the audience and its messages; sending is a separate approval."""

import uuid
from collections.abc import Sequence

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.identity import User
from app.modules.activity.service import log
from app.modules.candidates.models import Candidate, Lead
from app.modules.candidates.rules import outreach_message
from app.modules.leads.service import candidates_of
from app.modules.messaging.models import Action, Campaign
from app.modules.messaging.schemas import (
    ActionOut,
    AudienceFilterIn,
    CampaignIn,
    CampaignOut,
    RecipientOut,
)
from app.modules.messaging.service import approve_action, recipient_of


async def _audience(db: AsyncSession, filters: AudienceFilterIn) -> Sequence[Lead]:
    query = (
        select(Lead)
        .join(Candidate, Candidate.id == Lead.candidate_id)
        .where(Lead.status.not_in(["not_interested", "converted"]))
    )
    if filters.potential:
        query = query.where(Lead.potential == filters.potential)
    if filters.certification:
        query = query.where(Candidate.certification_selected == filters.certification)
    if filters.industry:
        query = query.where(Candidate.industry == filters.industry)
    return (await db.scalars(query.order_by(Lead.id))).all()


async def preview_audience(db: AsyncSession, filters: AudienceFilterIn) -> list[RecipientOut]:
    leads = await _audience(db, filters)
    candidates = await candidates_of(db, leads)
    return [
        RecipientOut(
            lead_id=lead.id,
            name=candidates[lead.candidate_id].name,
            company=candidates[lead.candidate_id].company,
            program=lead.recommended_program,
            message=outreach_message(candidates[lead.candidate_id], lead.recommended_program),
        )
        for lead in leads
    ]


async def campaigns_out(db: AsyncSession, campaigns: Sequence[Campaign]) -> list[CampaignOut]:
    actions = await db.scalars(
        select(Action).where(Action.campaign_id.in_([c.id for c in campaigns])).order_by(Action.id)
    )
    grouped: dict[uuid.UUID, list[ActionOut]] = {c.id: [] for c in campaigns}
    for action in actions.all():
        if action.campaign_id:
            grouped[action.campaign_id].append(ActionOut.model_validate(action))
    return [
        CampaignOut(
            id=c.id,
            name=c.name,
            channel=c.channel,
            status=c.status,
            created_at=c.created_at,
            actions=grouped[c.id],
        )
        for c in campaigns
    ]


async def list_campaigns(db: AsyncSession) -> list[CampaignOut]:
    found = (await db.scalars(select(Campaign).order_by(Campaign.id.desc()))).all()
    return await campaigns_out(db, found)


async def create_campaign(db: AsyncSession, user: User, payload: CampaignIn) -> CampaignOut:
    leads = await _audience(db, payload.audience_filter)
    if not leads:
        raise HTTPException(422, "Tidak ada lead yang cocok dengan audiens ini")
    campaign = Campaign(
        name=payload.name,
        channel=payload.channel,
        audience_filter=payload.audience_filter.model_dump(exclude_none=True),
    )
    db.add(campaign)
    await db.flush()
    await db.refresh(campaign)
    candidates = await candidates_of(db, leads)
    for lead in leads:
        candidate = candidates[lead.candidate_id]
        db.add(
            Action(
                candidate_id=candidate.id,
                lead_id=lead.id,
                campaign_id=campaign.id,
                channel=payload.channel,
                recipient=recipient_of(candidate, payload.channel),
                message=outreach_message(candidate, lead.recommended_program),
            )
        )
    log(
        db,
        "campaign_proposed",
        user=user,
        status="proposed",
        details={"campaign_id": str(campaign.id), "count": len(leads)},
    )
    await db.flush()
    return (await campaigns_out(db, [campaign]))[0]


async def send_campaign(db: AsyncSession, user: User, campaign_id: uuid.UUID) -> CampaignOut:
    campaign = await db.get(Campaign, campaign_id, with_for_update=True, populate_existing=True)
    if campaign is None:
        raise HTTPException(404, "Kampanye tidak ditemukan")
    actions = (
        await db.scalars(
            select(Action).where(Action.campaign_id == campaign_id).order_by(Action.id)
        )
    ).all()
    for action in actions:
        if action.state == "proposed":
            await approve_action(db, user, action.id)
    campaign.status = "completed" if all(a.state == "completed" for a in actions) else "failed"
    await db.flush()
    return (await campaigns_out(db, [campaign]))[0]
