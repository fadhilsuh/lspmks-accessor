import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, File, Query, Response, UploadFile

from app.core.auth import require_role
from app.core.db import DB
from app.core.identity import User
from app.modules.activity.service import log
from app.modules.assessors.models import AssessorAvailability
from app.modules.candidates import comparison, matching, service
from app.modules.candidates.models import Certification
from app.modules.candidates.schemas import (
    AssessorDetailOut,
    AssignmentIn,
    CandidateFromCvOut,
    CandidateIn,
    CandidateListOut,
    CandidateOut,
    MatchingListOut,
)
from app.modules.cvs import rules as cv_rules
from app.modules.cvs import service as cvs
from app.modules.cvs.schemas import CvComparisonIn, CvComparisonOut, CvFileOut

router = APIRouter(tags=["candidates"])

CertificationUser = Annotated[User, Depends(require_role("owner", "admin", "certification"))]


@router.get("/candidates")
async def list_candidates(db: DB, _: CertificationUser) -> CandidateListOut:
    return CandidateListOut(items=await service.list_candidates(db))


@router.post("/candidates", status_code=201)
async def create_candidate(db: DB, _: CertificationUser, payload: CandidateIn) -> CandidateOut:
    return await service.create_candidate(db, payload)


@router.post("/candidates/from-cv", status_code=201)
async def create_candidate_from_cv(
    db: DB, user: CertificationUser, file: Annotated[UploadFile, File()]
) -> CandidateFromCvOut:
    data = await file.read(cv_rules.MAX_BYTES + 1)
    return await service.create_candidate_from_cv(db, user, file.filename or "cv.txt", data)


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


@router.post("/candidates/{candidate_id}/cv", status_code=201)
async def create_candidate_cv(
    db: DB,
    user: CertificationUser,
    candidate_id: uuid.UUID,
    file: Annotated[UploadFile, File()],
) -> CandidateOut:
    data = await file.read(cv_rules.MAX_BYTES + 1)
    return await service.attach_candidate_cv(
        db, user, candidate_id, file.filename or "cv.txt", data
    )


@router.get("/candidates/{candidate_id}/cv")
async def get_candidate_cv(db: DB, _: CertificationUser, candidate_id: uuid.UUID) -> CvFileOut:
    await service.get_candidate(db, candidate_id)
    return await cvs.file_out(db, await cvs.require_file(db, "candidate", candidate_id))


@router.get("/candidates/{candidate_id}/cv-file", response_class=Response)
async def get_candidate_cv_file(db: DB, _: CertificationUser, candidate_id: uuid.UUID) -> Response:
    await service.get_candidate(db, candidate_id)
    stored = await cvs.require_file(db, "candidate", candidate_id)
    filename = stored.filename.replace('"', "")
    return Response(
        stored.content,
        media_type=stored.content_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.delete("/candidates/{candidate_id}/cv")
async def delete_candidate_cv(
    db: DB, user: CertificationUser, candidate_id: uuid.UUID
) -> CandidateOut:
    return await service.remove_candidate_cv(db, user, candidate_id)


@router.post("/candidates/{candidate_id}/cv-comparisons")
async def create_cv_comparison(
    db: DB, user: CertificationUser, candidate_id: uuid.UUID, payload: CvComparisonIn
) -> CvComparisonOut:
    result = await comparison.compare_cvs(db, candidate_id, payload.assessor_id)
    log(
        db,
        "cv_compared",
        candidate_id=candidate_id,
        user=user,
        details={"assessor_id": str(payload.assessor_id), "engine": result.engine},
    )
    return result
