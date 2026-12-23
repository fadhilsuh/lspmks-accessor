import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, File, Response, UploadFile

from app.core.auth import require_role
from app.core.db import DB
from app.core.identity import User
from app.modules.assessors import rules, service
from app.modules.assessors.schemas import (
    AssessorImportOut,
    AssessorIn,
    AssessorListOut,
    AssessorOut,
    ImportMappingIn,
    ImportResultOut,
    ImportValidationOut,
)

router = APIRouter(tags=["assessors"])

XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
CertificationUser = Annotated[User, Depends(require_role("owner", "admin", "certification"))]


@router.get("/assessors")
async def list_assessors(db: DB, _: CertificationUser) -> AssessorListOut:
    found = await service.list_assessors(db)
    return AssessorListOut(items=[AssessorOut.model_validate(a) for a in found])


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
