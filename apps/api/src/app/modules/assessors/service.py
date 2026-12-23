import uuid
from collections.abc import Sequence

import anyio
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.identity import User
from app.modules.activity.service import log
from app.modules.assessors import rules
from app.modules.assessors.models import Assessor, ImportBatch
from app.modules.assessors.schemas import (
    AssessorImportOut,
    AssessorIn,
    ImportErrorOut,
    ImportResultOut,
    ImportValidationOut,
)

NOT_FOUND = "Asesor tidak ditemukan"
IMPORT_NOT_FOUND = "Berkas impor tidak ditemukan"
DUPLICATE_EMAIL = "Asesor dengan email ini sudah ada"
PREVIEW_ROWS = 5


async def list_assessors(db: AsyncSession) -> Sequence[Assessor]:
    return (await db.scalars(select(Assessor).order_by(Assessor.id))).all()


async def get_assessor(db: AsyncSession, assessor_id: uuid.UUID) -> Assessor:
    assessor = await db.get(Assessor, assessor_id)
    if assessor is None:
        raise HTTPException(404, NOT_FOUND)
    return assessor


async def create_assessor(db: AsyncSession, user: User, payload: AssessorIn) -> Assessor:
    taken = await db.scalar(select(Assessor.id).where(Assessor.email == payload.email))
    if taken:
        raise HTTPException(409, DUPLICATE_EMAIL)
    assessor = Assessor(**payload.model_dump())
    db.add(assessor)
    log(db, "assessor_created", user=user, details={"assessor": assessor.name})
    await db.flush()
    return assessor


async def update_assessor(
    db: AsyncSession, user: User, assessor_id: uuid.UUID, payload: AssessorIn
) -> Assessor:
    # Locked: the capacity check must not race an assignment.
    assessor = await db.get(Assessor, assessor_id, with_for_update=True)
    if assessor is None:
        raise HTTPException(404, NOT_FOUND)
    if payload.max_candidates < assessor.current_candidates:
        raise HTTPException(422, "Kapasitas tidak boleh di bawah jumlah penugasan saat ini")
    for field, value in payload.model_dump().items():
        setattr(assessor, field, value)
    log(db, "assessor_updated", user=user, details={"assessor": assessor.name})
    await db.flush()
    return assessor


async def create_import(db: AsyncSession, filename: str, data: bytes) -> AssessorImportOut:
    try:
        # openpyxl is synchronous and CPU-bound.
        rows = await anyio.to_thread.run_sync(rules.parse_file, filename, data)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    batch = ImportBatch(filename=filename, rows=rows)
    db.add(batch)
    await db.flush()
    return AssessorImportOut(
        id=batch.id,
        headers=list(rows[0]),
        preview=rows[:PREVIEW_ROWS],
        row_count=len(rows),
        fields=rules.FIELDS,
    )


async def _batch(db: AsyncSession, batch_id: uuid.UUID, *, lock: bool = False) -> ImportBatch:
    batch = await db.get(ImportBatch, batch_id, with_for_update=lock or None)
    if batch is None:
        raise HTTPException(404, IMPORT_NOT_FOUND)
    return batch


async def _validate(db: AsyncSession, batch: ImportBatch, mapping: dict[str, str]):
    emails = (await db.scalars(select(Assessor.email))).all()
    return rules.validate_rows(batch.rows, mapping, emails)


async def validate_import(
    db: AsyncSession, batch_id: uuid.UUID, mapping: dict[str, str]
) -> ImportValidationOut:
    batch = await _batch(db, batch_id)
    valid, errors, duplicates = await _validate(db, batch, mapping)
    return ImportValidationOut(
        rows_detected=len(batch.rows),
        valid_rows=len(valid),
        invalid_rows=len(errors) - duplicates,
        duplicates=duplicates,
        errors=[ImportErrorOut(row=row, message=message) for row, message in errors],
    )


async def confirm_import(
    db: AsyncSession, user: User, batch_id: uuid.UUID, mapping: dict[str, str]
) -> ImportResultOut:
    """All or nothing, and only once per batch."""
    batch = await _batch(db, batch_id, lock=True)
    if batch.imported:
        raise HTTPException(409, "Berkas ini sudah diimpor")
    valid, errors, _ = await _validate(db, batch, mapping)
    if errors:
        raise HTTPException(422, "Perbaiki baris yang tidak valid atau duplikat sebelum mengimpor")
    if not valid:
        raise HTTPException(422, "Tidak ada baris valid untuk diimpor")
    db.add_all(Assessor(**assessor.model_dump()) for assessor in valid)
    batch.imported = True
    log(
        db,
        "assessors_imported",
        user=user,
        details={"count": len(valid), "filename": batch.filename},
    )
    await db.flush()
    return ImportResultOut(imported=len(valid))
