import uuid
from collections import Counter
from collections.abc import Sequence

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.identity import User
from app.modules.activity.service import log
from app.modules.assessors.models import Assessor
from app.modules.assessors.schemas import AssessorOut
from app.modules.assessors.service import get_assessor
from app.modules.candidates import ai, matching, rules
from app.modules.candidates.models import AssessorMatch, Candidate, Lead
from app.modules.candidates.schemas import (
    AssessorDetailOut,
    AssessorStatisticsOut,
    AssignedCandidateOut,
    CandidateFromCvOut,
    CandidateIn,
    CandidateOut,
    LeadRecordOut,
    MatchOut,
)
from app.modules.cvs import profile as cv_profile
from app.modules.cvs import service as cvs
from app.modules.prompts.service import instructions_for

NOT_FOUND = "Kandidat tidak ditemukan"
DUPLICATE_EMAIL = "Kandidat dengan email ini sudah ada"


async def get_candidate(db: AsyncSession, candidate_id: uuid.UUID, *, lock: bool = False):
    candidate = await db.get(
        Candidate, candidate_id, with_for_update=lock or None, populate_existing=lock
    )
    if candidate is None:
        raise HTTPException(404, NOT_FOUND)
    return candidate


async def candidates_out(db: AsyncSession, candidates: Sequence[Candidate]) -> list[CandidateOut]:
    """Batch-loads matches, assessors and leads, so a list never queries once per row."""
    ids = [candidate.id for candidate in candidates]
    matches = await matching.matches_by_candidate(db, ids)
    assessors = await matching.assessors_by_id(
        db,
        {m.assessor_id for found in matches.values() for m in found}
        | {c.assigned_assessor_id for c in candidates if c.assigned_assessor_id},
    )
    leads = {
        lead.candidate_id: LeadRecordOut.model_validate(lead)
        for lead in (await db.scalars(select(Lead).where(Lead.candidate_id.in_(ids)))).all()
    }
    cv_files = await cvs.files_by_owner(db, "candidate", ids)
    result = []
    for candidate in candidates:
        intelligence = candidate.intelligence
        columns = {
            field: getattr(candidate, field)
            for field in CandidateOut.model_fields
            if field in Candidate.__table__.columns
        }
        stored = cv_files.get(candidate.id)
        result.append(
            CandidateOut(
                **columns,
                cv_file=await cvs.file_out(db, stored) if stored else None,
                screening=intelligence.get("screening"),
                lead_score=intelligence.get("lead"),
                engine=intelligence.get("engine", ""),
                matches=[
                    MatchOut.model_validate(
                        {
                            **{
                                name: getattr(match, name)
                                for name in MatchOut.model_fields
                                if name != "assessor"
                            },
                            "assessor": assessors[match.assessor_id],
                        }
                    )
                    for match in matches.get(candidate.id, [])
                ],
                assessor=assessors.get(candidate.assigned_assessor_id),
                lead=leads.get(candidate.id),
            )
        )
    return result


async def candidate_out(db: AsyncSession, candidate: Candidate) -> CandidateOut:
    return (await candidates_out(db, [candidate]))[0]


async def list_candidates(db: AsyncSession) -> list[CandidateOut]:
    # ponytail: every row, filtered in the browser; paginate when a workspace gets large.
    found = (await db.scalars(select(Candidate).order_by(Candidate.id))).all()
    return await candidates_out(db, found)


async def process(db: AsyncSession, candidate: Candidate) -> None:
    """Screen, score the lead potential, then refresh the recommendations."""
    result = rules.screening(candidate)
    result["reasoning"], engine = await ai.narrative(
        result["reasoning"], await instructions_for(db, "screening_explanation")
    )
    candidate.screening_score = result["score"]
    candidate.screening_status = result["status"]
    candidate.intelligence = {
        "screening": result,
        "lead": rules.lead_score(candidate),
        "engine": engine,
    }
    log(
        db,
        "cv_screened",
        candidate_id=candidate.id,
        source="ai",
        details={"score": result["score"]},
    )
    log(db, result["status"], candidate_id=candidate.id, source="ai")
    await db.flush()
    await matching.recalculate(db, candidate)


async def create_candidate(db: AsyncSession, payload: CandidateIn) -> CandidateOut:
    taken = await db.scalar(select(Candidate.id).where(Candidate.email == payload.email))
    if taken:
        raise HTTPException(409, DUPLICATE_EMAIL)
    candidate = Candidate(**payload.model_dump(), intelligence={})
    db.add(candidate)
    await db.flush()
    await process(db, candidate)
    return await candidate_out(db, candidate)


async def create_candidate_from_cv(
    db: AsyncSession, user: User, filename: str, data: bytes
) -> CandidateFromCvOut:
    """Create, store the CV, then screen and match in one step."""
    _, text = await cvs.extract_upload(filename, data)
    fields, engine = await cvs.candidate_profile(filename, text)
    fields["email"] = await _candidate_email(db, fields["email"])
    created = await create_candidate(db, CandidateIn(**fields))
    stored = await attach_candidate_cv(db, user, created.id, filename, data)
    return CandidateFromCvOut(candidate=stored, extraction_engine=engine)


async def _candidate_email(db: AsyncSession, email: str) -> str:
    if email:
        taken = await db.scalar(select(Candidate.id).where(Candidate.email == email))
        if taken:
            raise HTTPException(409, DUPLICATE_EMAIL)
        return email
    while True:
        generated = cv_profile.placeholder_email(uuid.uuid7().hex)
        taken = await db.scalar(select(Candidate.id).where(Candidate.email == generated))
        if not taken:
            return generated


async def screen_candidate(db: AsyncSession, candidate_id: uuid.UUID) -> CandidateOut:
    candidate = await get_candidate(db, candidate_id, lock=True)
    await process(db, candidate)
    return await candidate_out(db, candidate)


async def match_candidate(db: AsyncSession, candidate_id: uuid.UUID) -> CandidateOut:
    candidate = await get_candidate(db, candidate_id, lock=True)
    await matching.recalculate(db, candidate)
    await db.flush()
    return await candidate_out(db, candidate)


async def assign_assessor(
    db: AsyncSession, user: User, candidate_id: uuid.UUID, assessor_id: uuid.UUID
) -> CandidateOut:
    """Moves one workload slot, with both assessors locked and capacity checked live."""
    candidate = await get_candidate(db, candidate_id, lock=True)
    if candidate.screening_status != "eligible":
        raise HTTPException(409, "Hanya kandidat yang layak yang dapat ditugaskan")
    previous = candidate.assigned_assessor_id
    # Locked in id order so two reassignments cannot deadlock.
    locked = {
        assessor.id: assessor
        for assessor in (
            await db.scalars(
                select(Assessor)
                .where(Assessor.id.in_([assessor_id, *([previous] if previous else [])]))
                .order_by(Assessor.id)
                .with_for_update()
                .execution_options(populate_existing=True)
            )
        ).all()
    }
    assessor = locked.get(assessor_id)
    if assessor is None:
        raise HTTPException(404, "Asesor tidak ditemukan")
    if previous == assessor.id:
        return await candidate_out(db, candidate)
    if (
        not assessor.active
        or assessor.availability == "unavailable"
        or assessor.current_candidates >= assessor.max_candidates
    ):
        raise HTTPException(409, "Asesor tidak aktif, tidak tersedia, atau kapasitasnya penuh")
    if previous:
        locked[previous].current_candidates -= 1
    candidate.assigned_assessor_id = assessor.id
    assessor.current_candidates += 1
    log(
        db,
        "assessor_assigned",
        candidate_id=candidate.id,
        user=user,
        details={"assessor": assessor.name},
    )
    await db.flush()
    return await candidate_out(db, candidate)


async def assessor_detail(db: AsyncSession, assessor_id: uuid.UUID) -> AssessorDetailOut:
    """An assessor with their assigned candidates; here because candidates sit above."""
    assessor = await get_assessor(db, assessor_id)
    candidates = (
        await db.scalars(
            select(Candidate)
            .where(Candidate.assigned_assessor_id == assessor_id)
            .order_by(Candidate.id)
        )
    ).all()
    scores = (
        await db.scalars(
            select(AssessorMatch.score).where(AssessorMatch.assessor_id == assessor_id)
        )
    ).all()

    def top(values: list[str]) -> str | None:
        return Counter(values).most_common(1)[0][0] if values else None

    return AssessorDetailOut(
        assessor=AssessorOut.model_validate(assessor),
        candidates=[AssignedCandidateOut.model_validate(c) for c in candidates],
        statistics=AssessorStatisticsOut(
            matched=len(scores),
            average=round(sum(scores) / len(scores)) if scores else 0,
            top_industry=top([c.industry for c in candidates]),
            top_certification=top([c.certification_selected for c in candidates]),
        ),
        cv=await _assessor_cv(db, assessor_id),
    )


async def _assessor_cv(db: AsyncSession, assessor_id: uuid.UUID):
    stored = await cvs.get_file(db, "assessor", assessor_id)
    return await cvs.file_out(db, stored) if stored else None


async def attach_candidate_cv(
    db: AsyncSession, user: User, candidate_id: uuid.UUID, filename: str, data: bytes
) -> CandidateOut:
    candidate = await get_candidate(db, candidate_id, lock=True)
    stored = await cvs.save_file(
        db,
        user,
        owner_kind="candidate",
        owner_id=candidate.id,
        filename=filename,
        data=data,
    )
    candidate.cv_text = stored.extracted_text
    log(db, "cv_uploaded", candidate_id=candidate.id, user=user, details={"filename": filename})
    await process(db, candidate)
    return await candidate_out(db, candidate)


async def remove_candidate_cv(
    db: AsyncSession, user: User, candidate_id: uuid.UUID
) -> CandidateOut:
    candidate = await get_candidate(db, candidate_id, lock=True)
    await cvs.delete_file(db, "candidate", candidate.id)
    log(db, "cv_deleted", candidate_id=candidate.id, user=user)
    await db.flush()
    return await candidate_out(db, candidate)
