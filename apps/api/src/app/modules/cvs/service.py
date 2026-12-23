import uuid
from collections.abc import Awaitable, Callable, Sequence
from typing import Any

import anyio
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.identity import User
from app.core.settings import settings
from app.modules.cvs import ai, profile, rules
from app.modules.cvs.models import CvFile, CvOwnerKind
from app.modules.cvs.schemas import CvExtractionOut, CvFileOut

NOT_FOUND = "Berkas CV tidak ditemukan"


async def extract_upload(filename: str, data: bytes) -> tuple[str, str]:
    """(content type, extracted text). CPU-bound parsers run in a worker thread."""
    try:
        kind = rules.check_upload(filename, data)
        text = await anyio.to_thread.run_sync(rules.extract_text, filename, data)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    return kind, text


async def extraction_out(filename: str, data: bytes) -> CvExtractionOut:
    _, text = await extract_upload(filename, data)
    return CvExtractionOut(filename=filename, size_bytes=len(data), text=text)


async def candidate_profile(filename: str, text: str) -> tuple[dict[str, Any], str]:
    """Normalized candidate fields and the engine that produced them."""
    return await _profile(filename, text, ai.candidate_profile, profile.normalize_candidate)


async def assessor_profile(filename: str, text: str) -> tuple[dict[str, Any], str]:
    """Normalized assessor fields and the engine that produced them."""
    return await _profile(filename, text, ai.assessor_profile, profile.normalize_assessor)


async def _profile(
    filename: str,
    text: str,
    extract: Callable[[str, str], Awaitable[dict[str, Any] | None]],
    normalize: Callable[[dict[str, Any], str, str], dict[str, Any]],
) -> tuple[dict[str, Any], str]:
    judged = await extract(filename, text)
    if judged is None:
        engine = ai.FALLBACK if settings.openai_api_key else ai.DETERMINISTIC
        return normalize({}, filename, text), engine
    return normalize(judged, filename, text), ai.ASSISTED


async def get_file(db: AsyncSession, owner_kind: CvOwnerKind, owner_id: uuid.UUID) -> CvFile | None:
    return await db.scalar(
        select(CvFile).where(CvFile.owner_kind == owner_kind, CvFile.owner_id == owner_id)
    )


async def require_file(db: AsyncSession, owner_kind: CvOwnerKind, owner_id: uuid.UUID) -> CvFile:
    found = await get_file(db, owner_kind, owner_id)
    if found is None:
        raise HTTPException(404, NOT_FOUND)
    return found


async def save_file(
    db: AsyncSession,
    user: User | None,
    *,
    owner_kind: CvOwnerKind,
    owner_id: uuid.UUID,
    filename: str,
    data: bytes,
) -> CvFile:
    kind, text = await extract_upload(filename, data)
    current = await get_file(db, owner_kind, owner_id)
    if current is None:
        current = CvFile(owner_kind=owner_kind, owner_id=owner_id)
        db.add(current)
    current.filename = filename.rsplit("/", 1)[-1][:200]
    current.content_type = kind
    current.size_bytes = len(data)
    current.content = data
    current.extracted_text = text
    current.uploaded_by_id = user.id if user else None
    await db.flush()
    return current


async def delete_file(db: AsyncSession, owner_kind: CvOwnerKind, owner_id: uuid.UUID) -> None:
    current = await require_file(db, owner_kind, owner_id)
    await db.delete(current)
    await db.flush()


async def file_out(db: AsyncSession, cv: CvFile) -> CvFileOut:
    name = ""
    if cv.uploaded_by_id:
        user = await db.get(User, cv.uploaded_by_id)
        name = user.name if user else ""
    return CvFileOut(
        id=cv.id,
        filename=cv.filename,
        content_type=cv.content_type,
        size_bytes=cv.size_bytes,
        extracted_text=cv.extracted_text,
        uploaded_at=cv.uploaded_at,
        uploaded_by_name=name,
    )


async def files_by_owner(
    db: AsyncSession, owner_kind: CvOwnerKind, owner_ids: Sequence[uuid.UUID]
) -> dict[uuid.UUID, CvFile]:
    if not owner_ids:
        return {}
    found = await db.scalars(
        select(CvFile).where(CvFile.owner_kind == owner_kind, CvFile.owner_id.in_(owner_ids))
    )
    return {cv.owner_id: cv for cv in found.all()}
