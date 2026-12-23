import uuid
from collections.abc import Sequence

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.identity import User
from app.modules.activity import service as activity
from app.modules.activity.schemas import ActivityOut
from app.modules.candidates import rules
from app.modules.candidates.models import Candidate, Lead
from app.modules.candidates.schemas import LeadRecordOut
from app.modules.candidates.service import get_candidate
from app.modules.leads.schemas import (
    LeadCandidateOut,
    LeadIn,
    LeadOut,
    LeadSuggestionOut,
    LeadUpdateIn,
)

NOT_FOUND = "Lead tidak ditemukan"


async def get_lead(db: AsyncSession, lead_id: uuid.UUID, *, lock: bool = False) -> Lead:
    lead = await db.get(Lead, lead_id, with_for_update=lock or None, populate_existing=lock)
    if lead is None:
        raise HTTPException(404, NOT_FOUND)
    return lead


async def candidates_of(db: AsyncSession, leads: Sequence[Lead]) -> dict[uuid.UUID, Candidate]:
    ids = [lead.candidate_id for lead in leads]
    found = await db.scalars(select(Candidate).where(Candidate.id.in_(ids)))
    return {candidate.id: candidate for candidate in found.all()}


async def leads_out(db: AsyncSession, leads: Sequence[Lead]) -> list[LeadOut]:
    candidates = await candidates_of(db, leads)
    latest = await activity.latest_by_candidate(db, list(candidates))
    result = []
    for lead in leads:
        candidate = candidates[lead.candidate_id]
        last = latest.get(candidate.id)
        contact = {
            field: getattr(candidate, field)
            for field in LeadCandidateOut.model_fields
            if field != "summary"
        }
        result.append(
            LeadOut(
                **LeadRecordOut.model_validate(lead).model_dump(),
                candidate=LeadCandidateOut(
                    **contact,
                    summary=candidate.intelligence.get("lead", {}).get("summary", ""),
                ),
                last_activity=ActivityOut.model_validate(last) if last else None,
            )
        )
    return result


async def lead_out(db: AsyncSession, lead: Lead) -> LeadOut:
    return (await leads_out(db, [lead]))[0]


async def list_leads(db: AsyncSession) -> list[LeadOut]:
    found = (await db.scalars(select(Lead).order_by(Lead.id.desc()))).all()
    return await leads_out(db, found)


async def _eligible(db: AsyncSession, candidate_id: uuid.UUID, *, lock: bool = False):
    candidate = await get_candidate(db, candidate_id, lock=lock)
    if candidate.screening_status != "eligible":
        raise HTTPException(409, "Hanya kandidat yang layak yang dapat menjadi lead")
    return candidate


async def preview_lead(db: AsyncSession, candidate_id: uuid.UUID) -> LeadSuggestionOut:
    candidate = await _eligible(db, candidate_id)
    result = rules.lead_score(candidate)
    return LeadSuggestionOut(
        **result,
        candidate_id=candidate.id,
        suggested_message=rules.outreach_message(candidate, result["programs"][0]),
    )


async def create_lead(db: AsyncSession, user: User, payload: LeadIn) -> LeadOut:
    # The candidate row lock serialises two clicks on "create lead".
    candidate = await _eligible(db, payload.candidate_id, lock=True)
    if await db.scalar(select(Lead.id).where(Lead.candidate_id == candidate.id)):
        raise HTTPException(409, "Kandidat ini sudah memiliki lead marketing")
    result = rules.lead_score(candidate)
    lead = Lead(
        candidate_id=candidate.id,
        score=result["score"],
        potential=result["potential"],
        recommended_program=payload.recommended_program,
        channel=payload.channel,
        suggested_message=payload.suggested_message,
        status="sent_to_marketing" if payload.send_to_marketing else "new",
    )
    db.add(lead)
    activity.log(db, "lead_generated", candidate_id=candidate.id, user=user)
    if payload.send_to_marketing:
        activity.log(db, "sent_to_marketing", candidate_id=candidate.id, user=user)
    await db.flush()
    await db.refresh(lead)
    return await lead_out(db, lead)


async def update_lead(
    db: AsyncSession, user: User, lead_id: uuid.UUID, payload: LeadUpdateIn
) -> LeadOut:
    lead = await get_lead(db, lead_id, lock=True)
    changes = payload.model_dump(exclude_none=True)
    for field, value in changes.items():
        setattr(lead, field, value)
    activity.log(db, "lead_updated", candidate_id=lead.candidate_id, user=user, details=changes)
    await db.flush()
    return await lead_out(db, lead)


async def handoff_lead(db: AsyncSession, user: User, candidate_id: uuid.UUID) -> LeadOut:
    lead = await db.scalar(select(Lead).where(Lead.candidate_id == candidate_id).with_for_update())
    if lead is None:
        raise HTTPException(404, "Buat lead marketing terlebih dahulu")
    if lead.status != "sent_to_marketing":
        if lead.status not in ("new", "ai_qualified"):
            raise HTTPException(409, "Lead ini sudah melewati tahap penyerahan")
        lead.status = "sent_to_marketing"
        activity.log(db, "sent_to_marketing", candidate_id=candidate_id, user=user)
        await db.flush()
    return await lead_out(db, lead)
