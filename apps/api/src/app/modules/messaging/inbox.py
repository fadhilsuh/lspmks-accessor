"""Conversations: delivered messages plus (simulated) candidate replies."""

import uuid
from dataclasses import asdict, dataclass
from datetime import UTC, datetime

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.identity import User
from app.core.settings import settings
from app.modules.activity.service import log
from app.modules.candidates.models import Channel, Lead
from app.modules.leads.service import candidates_of, get_lead
from app.modules.messaging.models import Action, Communication, IncomingMessage
from app.modules.messaging.schemas import ConversationOut, InboxMessageIn, ThreadMessageOut
from app.modules.messaging.service import approve_action, propose

REUSED_REQUEST = "ID permintaan sudah dipakai untuk pesan lain"


@dataclass
class _Activity:
    """The list preview of one conversation."""

    last_at: datetime
    last_channel: Channel
    last_message: str = ""
    unread: int = 0
    has_replied: bool = False

    def add(self, message: str, at: datetime, channel: Channel) -> None:
        if at >= self.last_at:
            self.last_message, self.last_at, self.last_channel = message, at, channel


async def list_conversations(db: AsyncSession) -> list[ConversationOut]:
    """One per lead, newest activity first. CVs and detailed profiles stay out."""
    leads = (await db.scalars(select(Lead))).all()
    candidates = await candidates_of(db, leads)
    last = {
        lead.id: _Activity(last_at=lead.created_at, last_channel=lead.channel) for lead in leads
    }
    outgoing = (await db.scalars(select(Communication).order_by(Communication.id))).all()
    incoming = (await db.scalars(select(IncomingMessage).order_by(IncomingMessage.id))).all()
    for sent in outgoing:
        if sent.lead_id in last:
            last[sent.lead_id].add(sent.message, sent.sent_at, sent.channel)
    for received in incoming:
        if received.lead_id in last:
            item = last[received.lead_id]
            item.has_replied = True
            item.unread += int(received.read_at is None)
            item.add(received.message, received.created_at, received.channel)
    conversations = [
        ConversationOut(
            lead_id=lead.id,
            name=candidates[lead.candidate_id].name,
            company=candidates[lead.candidate_id].company,
            status=lead.status,
            email=candidates[lead.candidate_id].email,
            phone=candidates[lead.candidate_id].phone,
            program=lead.recommended_program,
            **asdict(last[lead.id]),
        )
        for lead in leads
    ]
    return sorted(conversations, key=lambda c: (c.last_at, c.lead_id), reverse=True)


async def list_messages(db: AsyncSession, lead_id: uuid.UUID) -> list[ThreadMessageOut]:
    """Reading never marks anything read; that is its own request."""
    await get_lead(db, lead_id)
    incoming = await db.scalars(select(IncomingMessage).where(IncomingMessage.lead_id == lead_id))
    outgoing = await db.scalars(select(Communication).where(Communication.lead_id == lead_id))
    messages = [
        ThreadMessageOut(
            id=m.id,
            direction="incoming",
            channel=m.channel,
            message=m.message,
            created_at=m.created_at,
            unread=m.read_at is None,
        )
        for m in incoming.all()
    ] + [
        ThreadMessageOut(
            id=m.id,
            direction="outgoing",
            channel=m.channel,
            message=m.message,
            created_at=m.sent_at,
            unread=False,
        )
        for m in outgoing.all()
    ]
    return sorted(messages, key=lambda m: (m.created_at, m.id))


async def mark_read(db: AsyncSession, lead_id: uuid.UUID, up_to_id: uuid.UUID) -> int:
    """uuid7 ids are time-ordered, so later arrivals stay unread."""
    await get_lead(db, lead_id)
    unread = (
        await db.scalars(
            select(IncomingMessage).where(
                IncomingMessage.lead_id == lead_id,
                IncomingMessage.id <= up_to_id,
                IncomingMessage.read_at.is_(None),
            )
        )
    ).all()
    for message in unread:
        message.read_at = datetime.now(UTC)
    return len(unread)


async def simulate_reply(
    db: AsyncSession, user: User, lead_id: uuid.UUID, payload: InboxMessageIn
) -> IncomingMessage:
    if not settings.demo_enabled:
        raise HTTPException(403, "Simulasi hanya tersedia dalam mode demo")
    lead = await get_lead(db, lead_id, lock=True)
    existing = await db.scalar(
        select(IncomingMessage).where(IncomingMessage.external_id == payload.request_id)
    )
    if existing:
        if (existing.lead_id, existing.message, existing.channel) != (
            lead_id,
            payload.message,
            payload.channel,
        ):
            raise HTTPException(409, REUSED_REQUEST)
        return existing
    message = IncomingMessage(
        lead_id=lead_id,
        channel=payload.channel,
        message=payload.message,
        external_id=payload.request_id,
    )
    db.add(message)
    log(
        db,
        "reply_received",
        candidate_id=lead.candidate_id,
        user=user,
        details={"channel": payload.channel},
    )
    await db.flush()
    return message


async def send_reply(
    db: AsyncSession, user: User, lead_id: uuid.UUID, payload: InboxMessageIn
) -> Action:
    """Pressing Send is the approval of the composed reply."""
    lead = await get_lead(db, lead_id, lock=True)
    action = await db.scalar(select(Action).where(Action.client_request_id == payload.request_id))
    if action:
        if (action.lead_id, action.message, action.channel) != (
            lead_id,
            payload.message,
            payload.channel,
        ):
            raise HTTPException(409, REUSED_REQUEST)
        return action
    action = await propose(
        db, user, lead, payload.channel, payload.message, request_id=payload.request_id
    )
    previous = lead.status
    result = await approve_action(db, user, action.id)
    # A reply to an advanced lead must not push it back to "contacted".
    if previous in ("interested", "converted", "not_interested"):
        lead.status = previous
    return result
