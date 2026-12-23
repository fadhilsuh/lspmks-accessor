"""Reading and validating assessor spreadsheets. Pure: bytes in, rows out."""

import csv
import io
from collections.abc import Iterable
from itertools import islice
from zipfile import BadZipFile, ZipFile

from openpyxl import Workbook, load_workbook
from pydantic import ValidationError

from app.modules.assessors.schemas import AssessorIn

FIELDS = list(AssessorIn.model_fields)
MAX_BYTES = 5 * 1024 * 1024
MAX_EXPANDED_BYTES = 25 * 1024 * 1024
MAX_ROWS = 2000

SAMPLE_ROW = [
    "Dr. Surya Wijaya",
    "surya@example.com",
    "628123456789",
    "Enterprise Risk Management",
    "Banking, Insurance",
    "CRMP, CRMO",
    15,
    "Jakarta",
    "available",
    10,
    True,
]


def template_workbook() -> bytes:
    book = Workbook()
    sheet = book.active
    assert sheet is not None  # noqa: S101 - a new workbook always has a sheet
    sheet.append(FIELDS)
    sheet.append(SAMPLE_ROW)
    output = io.BytesIO()
    book.save(output)
    return output.getvalue()


def _read_rows(filename: str, data: bytes) -> list:
    name = filename.lower()
    if name.endswith(".csv"):
        try:
            text = data.decode("utf-8-sig")
        except UnicodeDecodeError as exc:
            raise ValueError("Berkas CSV harus memakai UTF-8") from exc
        return list(islice(csv.reader(io.StringIO(text)), MAX_ROWS + 2))
    if not name.endswith(".xlsx"):
        raise ValueError("Unggah berkas .csv atau .xlsx")
    try:
        with ZipFile(io.BytesIO(data)) as archive:
            if sum(entry.file_size for entry in archive.infolist()) > MAX_EXPANDED_BYTES:
                raise ValueError("Isi workbook melebihi 25 MB")
        workbook = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
        sheet = workbook.active
        if sheet is None:
            raise ValueError("Workbook tidak memiliki sheet")
        rows = list(islice(sheet.iter_rows(values_only=True), MAX_ROWS + 2))
        workbook.close()
    except (BadZipFile, KeyError, OSError) as exc:
        raise ValueError("Berkas tidak dapat dibaca; periksa format workbook") from exc
    return rows


def parse_file(filename: str, data: bytes) -> list[dict[str, str]]:
    """Rows keyed by column heading. ``ValueError`` carries the message for the user."""
    if len(data) > MAX_BYTES:
        raise ValueError("Ukuran berkas maksimal 5 MB")
    rows = _read_rows(filename, data)
    if len(rows) < 2:
        raise ValueError("Berkas harus berisi baris judul dan minimal satu baris data")
    if len(rows) > MAX_ROWS + 1:
        raise ValueError("Impor mendukung maksimal 2.000 baris")
    headers = [str(cell or "").strip() for cell in rows[0]]
    if any(not heading for heading in headers) or len(set(headers)) != len(headers):
        raise ValueError("Judul kolom harus terisi dan unik")
    parsed = [
        {
            heading: str(value).strip() if value is not None else ""
            for heading, value in zip(headers, row, strict=False)
        }
        for row in rows[1:]
        if any(value is not None and str(value).strip() for value in row)
    ]
    if not parsed:
        raise ValueError("Berkas tidak berisi baris data")
    return parsed


def validate_rows(
    rows: list[dict[str, str]], mapping: dict[str, str], existing_emails: Iterable[str]
) -> tuple[list[AssessorIn], list[tuple[int, str]], int]:
    """(valid assessors, (row number, message) errors, duplicate count)."""
    seen = set(existing_emails)
    valid: list[AssessorIn] = []
    errors: list[tuple[int, str]] = []
    duplicates = 0
    for index, row in enumerate(rows, 2):
        values = {field: row.get(mapping.get(field) or field, "") for field in FIELDS}
        try:
            assessor = AssessorIn.model_validate(values)
        except ValidationError as exc:
            fields = ", ".join(str(error["loc"][0]) for error in exc.errors())
            errors.append((index, f"Nilai tidak valid: {fields}"))
            continue
        if assessor.email in seen:
            duplicates += 1
            errors.append((index, f"Email duplikat: {assessor.email}"))
        else:
            seen.add(assessor.email)
            valid.append(assessor)
    return valid, errors, duplicates
