"""Propose -> approve -> execute. A completed action is never delivered again."""

import logging
import uuid

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.identity import User
from app.modules.activity.service import log
from app.modules.candidates.models import Candidate, Channel, Lead
from app.modules.candidates.service import get_candidate
from app.modules.leads.service import get_lead
from app.modules.messaging import provider as providers
from app.modules.messaging.models import Action, Communication
from app.modules.messaging.schemas import ActionIn

logger = logging.getLogger(__name__)


def recipient_of(candidate: Candidate, channel: Channel) -> str:
    return candidate.phone if channel == "whatsapp" else candidate.email


async def propose(
    db: AsyncSession,
    user: User,
    lead: Lead,
    channel: Channel,
    message: str,
    *,
    request_id: str | None = None,
) -> Action:
    candidate = await get_candidate(db, lead.candidate_id)
    action = Action(
        candidate_id=candidate.id,
        lead_id=lead.id,
        channel=channel,
        recipient=recipient_of(candidate, channel),
        message=message,
        client_request_id=request_id,
    )
    db.add(action)
    await db.flush()
    log(
        db,
        "message_proposed",
        candidate_id=candidate.id,
        user=user,
        status="proposed",
        details={"action_id": str(action.id)},
    )
    return action


async def create_action(db: AsyncSession, user: User, payload: ActionIn) -> Action:
    lead = await get_lead(db, payload.lead_id)
    return await propose(db, user, lead, payload.channel, payload.message)


async def approve_action(db: AsyncSession, user: User, action_id: uuid.UUID) -> Action:
    """Binds the approver and delivers, in this transaction, under a row lock."""
    action = await db.get(Action, action_id, with_for_update=True, populate_existing=True)
    if action is None:
        raise HTTPException(404, "Pesan tidak ditemukan")
    if action.state == "completed":
        return action
    if action.state != "proposed":
        raise HTTPException(409, "Pesan ini tidak dapat disetujui lagi")
    action.state = "approved"
    action.approved_by = user.email
    log(
        db,
        "message_approved",
        candidate_id=action.candidate_id,
        user=user,
        status="approved",
        details={"action_id": str(action.id)},
    )
    action.state = "executing"
    await db.flush()
    try:
        delivery = await providers.provider.send(action.channel, action.recipient, action.message)
    except Exception as exc:
        logger.exception("Delivery failed for action %s", action.id)
        action.state, action.error = "failed", type(exc).__name__
        log(
            db,
            "message_failed",
            candidate_id=action.candidate_id,
            source="system",
            status="failed",
            details={"action_id": str(action.id)},
        )
    else:
        db.add(
            Communication(
                action_id=action.id,
                candidate_id=action.candidate_id,
                lead_id=action.lead_id,
                channel=action.channel,
                recipient=action.recipient,
                message=action.message,
                provider=delivery.provider,
                status=delivery.status,
            )
        )
        (await get_lead(db, action.lead_id)).status = "contacted"
        action.state = "completed"
        log(
            db,
            "whatsapp_sent" if action.channel == "whatsapp" else "email_sent",
            candidate_id=action.candidate_id,
            source="marketing",
            status="delivered",
            details={"provider": delivery.provider, "action_id": str(action.id)},
        )
    await db.flush()
    return action


async def list_communications(db: AsyncSession):
    found = await db.scalars(select(Communication).order_by(Communication.id.desc()))
    return found.all()
