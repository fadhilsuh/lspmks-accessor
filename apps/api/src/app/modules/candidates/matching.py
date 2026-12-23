"""Assessor recommendations: calculation, staleness and the review list."""

import hashlib
import json
import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.activity.service import log
from app.modules.assessors.models import Assessor, AssessorAvailability
from app.modules.assessors.schemas import AssessorOut
from app.modules.candidates import ai, rules
from app.modules.candidates.models import AssessorMatch, Candidate, Certification
from app.modules.candidates.schemas import MatchingListOut, MatchingRowOut, MatchSummaryOut
from app.modules.cvs.models import CvFile
from app.modules.prompts.service import instructions_for


async def assessor_fingerprint(db: AsyncSession) -> str:
    """A hash of every assessor input that affects recommendations."""
    rows = await db.execute(
        select(
            Assessor.id,
            Assessor.specialization,
            Assessor.industry_expertise,
            Assessor.certifications,
            Assessor.years_experience,
            Assessor.availability,
            Assessor.max_candidates,
            Assessor.current_candidates,
            Assessor.active,
        ).order_by(Assessor.id)
    )
    cvs = await db.execute(
        select(CvFile.owner_id, CvFile.extracted_text)
        .where(CvFile.owner_kind == "assessor")
        .order_by(CvFile.owner_id)
    )
    payload = json.dumps(
        {"assessors": [list(row) for row in rows.all()], "cvs": [list(row) for row in cvs.all()]},
        default=str,
    )
    return hashlib.sha256(payload.encode()).hexdigest()


# The model judges at most this many, the best by the rules, to bound the prompt.
SHORTLIST = 20


async def score_assessors(
    db: AsyncSession,
    candidate: Candidate,
    assessors: list[Assessor],
    *,
    use_llm: bool,
) -> tuple[list[tuple[Assessor, dict[str, Any]]], str]:
    """(assessor, score parts) pairs and the engine label.

    The model judges fit; availability and capacity stay facts from the rules.
    """
    scored = [(assessor, rules.match_score(candidate, assessor)) for assessor in assessors]
    if not use_llm or ai.settings.openai_api_key is None or not scored:
        return scored, ai.DETERMINISTIC
    shortlist = sorted(scored, key=lambda pair: -pair[1]["score"])[:SHORTLIST]
    found = await ai.assess(
        {
            "certification": candidate.certification_selected,
            "industry": candidate.industry,
            "position": candidate.position,
            "years_experience": candidate.years_experience,
            "skills": candidate.intelligence.get("screening", {}).get("skills", []),
        },
        [
            {
                "specialization": assessor.specialization,
                "industry_expertise": assessor.industry_expertise,
                "certifications": assessor.certifications,
                "years_experience": assessor.years_experience,
            }
            for assessor, _ in shortlist
        ],
        instructions=await instructions_for(db, "assessor_fit"),
    )
    if found is None:
        return scored, ai.FALLBACK
    judged = []
    for (assessor, parts), assessment in zip(shortlist, found, strict=True):
        merged = {**parts, **assessment.model_dump(exclude={"ref"})}
        merged["score"] = sum(v for k, v in merged.items() if k.endswith("_score"))
        judged.append((assessor, merged))
    return judged, ai.ASSISTED


async def recalculate(db: AsyncSession, candidate: Candidate, *, use_llm: bool = True) -> None:
    """Replace the candidate's saved recommendations. Never changes the assignment."""
    candidate.intelligence = {
        **candidate.intelligence,
        "matching": {
            "calculated_at": datetime.now(UTC).isoformat(),
            "assessor_fingerprint": await assessor_fingerprint(db),
        },
    }
    await db.execute(delete(AssessorMatch).where(AssessorMatch.candidate_id == candidate.id))
    if candidate.screening_status != "eligible":
        return
    assessors = (
        await db.scalars(
            select(Assessor)
            .where(
                Assessor.active.is_(True),
                Assessor.availability != "unavailable",
                Assessor.current_candidates < Assessor.max_candidates,
            )
            .order_by(Assessor.id)
        )
    ).all()
    scored, engine = await score_assessors(db, candidate, list(assessors), use_llm=use_llm)
    candidate.intelligence = {
        **candidate.intelligence,
        "matching": {**candidate.intelligence["matching"], "engine": engine},
    }
    db.add_all(
        AssessorMatch(candidate_id=candidate.id, assessor_id=assessor.id, **parts)
        for assessor, parts in scored
    )
    log(
        db,
        "assessor_matched" if assessors else "no_assessor_capacity",
        candidate_id=candidate.id,
        source="ai",
    )
    await db.flush()


async def list_matching(
    db: AsyncSession,
    *,
    page: int,
    page_size: int,
    certification: Certification | None,
    industry: str | None,
    availability: AssessorAvailability | None,
    minimum_score: int,
) -> MatchingListOut:
    """Eligible candidates with their saved top match. Reading never recalculates."""
    ranked = select(
        AssessorMatch.candidate_id,
        AssessorMatch.assessor_id,
        AssessorMatch.score,
        func.row_number()
        .over(
            partition_by=AssessorMatch.candidate_id,
            order_by=(AssessorMatch.score.desc(), AssessorMatch.assessor_id),
        )
        .label("rank"),
    ).subquery()
    query = (
        select(Candidate)
        .outerjoin(ranked, (ranked.c.candidate_id == Candidate.id) & (ranked.c.rank == 1))
        .outerjoin(Assessor, Assessor.id == ranked.c.assessor_id)
        .where(Candidate.screening_status == "eligible")
    )
    if certification:
        query = query.where(Candidate.certification_selected == certification)
    if industry:
        query = query.where(Candidate.industry == industry)
    if availability:
        query = query.where(Assessor.availability == availability)
    if minimum_score:
        query = query.where(ranked.c.score >= minimum_score)
    total = await db.scalar(
        query.with_only_columns(func.count(Candidate.id), maintain_column_froms=True)
    )
    candidates = (
        await db.scalars(
            query.order_by(Candidate.id).offset((page - 1) * page_size).limit(page_size)
        )
    ).all()
    matches = await matches_by_candidate(db, [candidate.id for candidate in candidates])
    assessors = await assessors_by_id(
        db,
        {m.assessor_id for found in matches.values() for m in found}
        | {c.assigned_assessor_id for c in candidates if c.assigned_assessor_id},
    )
    fingerprint = await assessor_fingerprint(db)
    items = []
    for candidate in candidates:
        metadata = candidate.intelligence.get("matching", {})
        items.append(
            MatchingRowOut(
                id=candidate.id,
                name=candidate.name,
                company=candidate.company,
                certification_selected=candidate.certification_selected,
                assessor=assessors.get(candidate.assigned_assessor_id),
                matches=[
                    MatchSummaryOut(
                        assessor_id=m.assessor_id,
                        score=m.score,
                        assessor=assessors[m.assessor_id],
                    )
                    for m in matches.get(candidate.id, [])[:2]
                ],
                calculated_at=metadata.get("calculated_at"),
                stale=metadata.get("assessor_fingerprint") != fingerprint,
            )
        )
    return MatchingListOut(items=items, total=total or 0, page=page, page_size=page_size)


async def matches_by_candidate(
    db: AsyncSession, candidate_ids: list[uuid.UUID]
) -> dict[uuid.UUID, list[AssessorMatch]]:
    """Best match first; ties go to the older assessor."""
    found = await db.scalars(
        select(AssessorMatch)
        .where(AssessorMatch.candidate_id.in_(candidate_ids))
        .order_by(AssessorMatch.score.desc(), AssessorMatch.assessor_id)
    )
    grouped: dict[uuid.UUID, list[AssessorMatch]] = {}
    for match in found.all():
        grouped.setdefault(match.candidate_id, []).append(match)
    return grouped


async def assessors_by_id(
    db: AsyncSession, assessor_ids: set[uuid.UUID]
) -> dict[uuid.UUID | None, AssessorOut]:
    found = await db.scalars(select(Assessor).where(Assessor.id.in_(assessor_ids)))
    return {assessor.id: AssessorOut.model_validate(assessor) for assessor in found.all()}
