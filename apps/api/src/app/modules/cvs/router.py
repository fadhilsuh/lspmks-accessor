from typing import Annotated

from fastapi import APIRouter, Depends, File, UploadFile

from app.core.auth import require_role
from app.core.identity import User
from app.modules.cvs import rules, service
from app.modules.cvs.schemas import CvExtractionOut

router = APIRouter(tags=["cvs"])

CertificationUser = Annotated[User, Depends(require_role("owner", "admin", "certification"))]


@router.post("/cv-extractions", status_code=201)
async def create_cv_extraction(
    _: CertificationUser, file: Annotated[UploadFile, File()]
) -> CvExtractionOut:
    data = await file.read(rules.MAX_BYTES + 1)
    return await service.extraction_out(file.filename or "", data)
