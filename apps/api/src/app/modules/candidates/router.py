import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.core.auth import require_role
from app.core.db import DB
from app.core.identity import User
from app.modules.assessors.models import AssessorAvailability
from app.modules.candidates import matching, service
from app.modules.candidates.models import Certification
from app.modules.candidates.schemas import (
    AssessorDetailOut,
    AssignmentIn,
    CandidateIn,
    CandidateListOut,
    CandidateOut,
    MatchingListOut,
)

router = APIRouter(tags=["candidates"])

CertificationUser = Annotated[User, Depends(require_role("owner", "admin", "certification"))]


@router.get("/candidates")
async def list_candidates(db: DB, _: CertificationUser) -> CandidateListOut:
    return CandidateListOut(items=await service.list_candidates(db))


@router.post("/candidates", status_code=201)
async def create_candidate(db: DB, _: CertificationUser, payload: CandidateIn) -> CandidateOut:
    return await service.create_candidate(db, payload)


@router.get("/candidates/{candidate_id}")
async def get_candidate(db: DB, _: CertificationUser, candidate_id: uuid.UUID) -> CandidateOut:
    return await service.candidate_out(db, await service.get_candidate(db, candidate_id))


@router.post("/candidates/{candidate_id}/screen")
async def screen_candidate(db: DB, _: CertificationUser, candidate_id: uuid.UUID) -> CandidateOut:
    return await service.screen_candidate(db, candidate_id)


@router.post("/candidates/{candidate_id}/match")
async def match_candidate(db: DB, _: CertificationUser, candidate_id: uuid.UUID) -> CandidateOut:
    return await service.match_candidate(db, candidate_id)


@router.post("/candidates/{candidate_id}/assign")
async def assign_assessor(
    db: DB, user: CertificationUser, candidate_id: uuid.UUID, payload: AssignmentIn
) -> CandidateOut:
    return await service.assign_assessor(db, user, candidate_id, payload.assessor_id)


@router.get("/matching")
async def list_matching(
    db: DB,
    _: CertificationUser,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 10,
    certification: Certification | None = None,
    industry: str | None = None,
    availability: AssessorAvailability | None = None,
    minimum_score: Annotated[int, Query(ge=0, le=100)] = 0,
) -> MatchingListOut:
    return await matching.list_matching(
        db,
        page=page,
        page_size=page_size,
        certification=certification,
        industry=industry,
        availability=availability,
        minimum_score=minimum_score,
    )


@router.get("/assessors/{assessor_id}")
async def get_assessor(db: DB, _: CertificationUser, assessor_id: uuid.UUID) -> AssessorDetailOut:
    return await service.assessor_detail(db, assessor_id)
