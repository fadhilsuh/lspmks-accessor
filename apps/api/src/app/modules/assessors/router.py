import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, File, Response, UploadFile

from app.core.auth import require_role
from app.core.db import DB
from app.core.identity import User
from app.modules.activity.service import log
from app.modules.assessors import rules, service
from app.modules.assessors.schemas import (
    AssessorFromCvOut,
    AssessorImportOut,
    AssessorIn,
    AssessorListOut,
    AssessorOut,
    ImportMappingIn,
    ImportResultOut,
    ImportValidationOut,
)
from app.modules.cvs import rules as cv_rules
from app.modules.cvs import service as cvs
from app.modules.cvs.schemas import CvFileOut

router = APIRouter(tags=["assessors"])

XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
CertificationUser = Annotated[User, Depends(require_role("owner", "admin", "certification"))]


@router.get("/assessors")
async def list_assessors(db: DB, _: CertificationUser) -> AssessorListOut:
    found = await service.list_assessors(db)
    return AssessorListOut(items=[AssessorOut.model_validate(a) for a in found])


@router.post("/assessors", status_code=201)
async def create_assessor(db: DB, user: CertificationUser, payload: AssessorIn) -> AssessorOut:
    return AssessorOut.model_validate(await service.create_assessor(db, user, payload))


@router.post("/assessors/from-cv", status_code=201)
async def create_assessor_from_cv(
    db: DB, user: CertificationUser, file: Annotated[UploadFile, File()]
) -> AssessorFromCvOut:
    data = await file.read(cv_rules.MAX_BYTES + 1)
    return await service.create_assessor_from_cv(db, user, file.filename or "cv.txt", data)


@router.get("/assessor-template", response_class=Response)
async def get_assessor_template(_: CertificationUser) -> Response:
    return Response(
        rules.template_workbook(),
        media_type=XLSX,
        headers={"Content-Disposition": "attachment; filename=template-asesor.xlsx"},
    )


@router.post("/assessor-imports", status_code=201)
async def create_assessor_import(
    db: DB, _: CertificationUser, file: Annotated[UploadFile, File()]
) -> AssessorImportOut:
    # One byte past the limit is enough to reject, without reading a huge body.
    data = await file.read(rules.MAX_BYTES + 1)
    return await service.create_import(db, file.filename or "", data)


@router.post("/assessor-imports/{import_id}/validate")
async def validate_assessor_import(
    db: DB, _: CertificationUser, import_id: uuid.UUID, payload: ImportMappingIn
) -> ImportValidationOut:
    return await service.validate_import(db, import_id, payload.mapping)


@router.post("/assessor-imports/{import_id}/confirm")
async def confirm_assessor_import(
    db: DB, user: CertificationUser, import_id: uuid.UUID, payload: ImportMappingIn
) -> ImportResultOut:
    return await service.confirm_import(db, user, import_id, payload.mapping)


@router.patch("/assessors/{assessor_id}")
async def update_assessor(
    db: DB, user: CertificationUser, assessor_id: uuid.UUID, payload: AssessorIn
) -> AssessorOut:
    return AssessorOut.model_validate(await service.update_assessor(db, user, assessor_id, payload))


@router.post("/assessors/{assessor_id}/cv", status_code=201)
async def create_assessor_cv(
    db: DB,
    user: CertificationUser,
    assessor_id: uuid.UUID,
    file: Annotated[UploadFile, File()],
) -> CvFileOut:
    await service.get_assessor(db, assessor_id)
    data = await file.read(cv_rules.MAX_BYTES + 1)
    stored = await cvs.save_file(
        db,
        user,
        owner_kind="assessor",
        owner_id=assessor_id,
        filename=file.filename or "cv.txt",
        data=data,
    )
    log(db, "cv_uploaded", user=user, details={"assessor_id": str(assessor_id)})
    return await cvs.file_out(db, stored)


@router.get("/assessors/{assessor_id}/cv")
async def get_assessor_cv(db: DB, _: CertificationUser, assessor_id: uuid.UUID) -> CvFileOut:
    await service.get_assessor(db, assessor_id)
    return await cvs.file_out(db, await cvs.require_file(db, "assessor", assessor_id))


@router.get("/assessors/{assessor_id}/cv-file", response_class=Response)
async def get_assessor_cv_file(db: DB, _: CertificationUser, assessor_id: uuid.UUID) -> Response:
    await service.get_assessor(db, assessor_id)
    stored = await cvs.require_file(db, "assessor", assessor_id)
    filename = stored.filename.replace('"', "")
    return Response(
        stored.content,
        media_type=stored.content_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.delete("/assessors/{assessor_id}/cv")
async def delete_assessor_cv(db: DB, user: CertificationUser, assessor_id: uuid.UUID) -> CvFileOut:
    await service.get_assessor(db, assessor_id)
    stored = await cvs.require_file(db, "assessor", assessor_id)
    out = await cvs.file_out(db, stored)
    await cvs.delete_file(db, "assessor", assessor_id)
    log(db, "cv_deleted", user=user, details={"assessor_id": str(assessor_id)})
    return out
