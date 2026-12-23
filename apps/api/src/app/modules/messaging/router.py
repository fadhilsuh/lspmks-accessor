import uuid
from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.auth import require_role
from app.core.db import DB
from app.core.identity import User
from app.core.settings import settings
from app.modules.messaging import campaigns, inbox, service
from app.modules.messaging.schemas import (
    ActionIn,
    ActionOut,
    AudienceOut,
    CampaignIn,
    CampaignListOut,
    CampaignOut,
    CommunicationListOut,
    CommunicationOut,
    ConversationListOut,
    InboxMessageIn,
    InboxReadIn,
    InboxReadOut,
    IncomingOut,
    ThreadOut,
)

router = APIRouter(tags=["messaging"])

MarketingUser = Annotated[User, Depends(require_role("owner", "admin", "marketing"))]


@router.post("/message-actions", status_code=201)
async def create_message_action(db: DB, user: MarketingUser, payload: ActionIn) -> ActionOut:
    return ActionOut.model_validate(await service.create_action(db, user, payload))


@router.post("/message-actions/{action_id}/approve")
async def approve_message_action(db: DB, user: MarketingUser, action_id: uuid.UUID) -> ActionOut:
    return ActionOut.model_validate(await service.approve_action(db, user, action_id))


@router.get("/communications")
async def list_communications(db: DB, _: MarketingUser) -> CommunicationListOut:
    found = await service.list_communications(db)
    return CommunicationListOut(items=[CommunicationOut.model_validate(c) for c in found])


@router.post("/campaigns/preview")
async def preview_campaign(db: DB, _: MarketingUser, payload: CampaignIn) -> AudienceOut:
    return AudienceOut(items=await campaigns.preview_audience(db, payload.audience_filter))


@router.get("/campaigns")
async def list_campaigns(db: DB, _: MarketingUser) -> CampaignListOut:
    return CampaignListOut(items=await campaigns.list_campaigns(db))


@router.post("/campaigns", status_code=201)
async def create_campaign(db: DB, user: MarketingUser, payload: CampaignIn) -> CampaignOut:
    return await campaigns.create_campaign(db, user, payload)


@router.post("/campaigns/{campaign_id}/send")
async def send_campaign(db: DB, user: MarketingUser, campaign_id: uuid.UUID) -> CampaignOut:
    return await campaigns.send_campaign(db, user, campaign_id)


@router.get("/inbox")
async def list_conversations(db: DB, _: MarketingUser) -> ConversationListOut:
    return ConversationListOut(
        items=await inbox.list_conversations(db), demo_mode=settings.demo_enabled
    )


@router.get("/inbox/{lead_id}/messages")
async def list_thread_messages(db: DB, _: MarketingUser, lead_id: uuid.UUID) -> ThreadOut:
    return ThreadOut(items=await inbox.list_messages(db, lead_id))


@router.post("/inbox/{lead_id}/read")
async def mark_conversation_read(
    db: DB, _: MarketingUser, lead_id: uuid.UUID, payload: InboxReadIn
) -> InboxReadOut:
    return InboxReadOut(read=await inbox.mark_read(db, lead_id, payload.up_to_id))


@router.post("/inbox/{lead_id}/simulate-reply", status_code=201)
async def simulate_reply(
    db: DB, user: MarketingUser, lead_id: uuid.UUID, payload: InboxMessageIn
) -> IncomingOut:
    return IncomingOut.model_validate(await inbox.simulate_reply(db, user, lead_id, payload))


@router.post("/inbox/{lead_id}/reply")
async def send_reply(
    db: DB, user: MarketingUser, lead_id: uuid.UUID, payload: InboxMessageIn
) -> ActionOut:
    return ActionOut.model_validate(await inbox.send_reply(db, user, lead_id, payload))
