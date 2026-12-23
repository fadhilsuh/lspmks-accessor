"""CV file checks, text extraction and a deterministic CV comparison. Pure: no I/O."""

import io
import re
from typing import Any
from zipfile import BadZipFile, ZipFile

from docx import Document
from pypdf import PdfReader

MAX_BYTES = 5 * 1024 * 1024
MAX_EXPANDED_BYTES = 25 * 1024 * 1024
MAX_TEXT = 50_000
MIN_TEXT = 20

PDF = "application/pdf"
DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
TXT = "text/plain"

TYPES = {
    ".pdf": PDF,
    ".docx": DOCX,
    ".txt": TXT,
}

COMPETENCIES = (
    "risk management",
    "manajemen risiko",
    "operational risk",
    "risiko operasional",
    "enterprise risk",
    "audit",
    "compliance",
    "kepatuhan",
    "leadership",
    "kepemimpinan",
    "internal control",
    "pengendalian internal",
    "credit risk",
    "market risk",
)

STOP = {
    "yang",
    "dan",
    "dengan",
    "untuk",
    "dari",
    "pada",
    "the",
    "and",
    "with",
    "from",
    "this",
    "that",
}


def extension_of(filename: str) -> str:
    name = filename.rsplit("/", 1)[-1].rsplit("\\", 1)[-1]
    dot = name.rfind(".")
    return name[dot:].lower() if dot >= 0 else ""


def check_upload(filename: str, data: bytes) -> str:
    """Return the content type, or raise ValueError with an Indonesian message."""
    if not data:
        raise ValueError("Berkas CV kosong")
    if len(data) > MAX_BYTES:
        raise ValueError("Berkas CV maksimal 5 MB")
    kind = TYPES.get(extension_of(filename))
    if kind is None:
        raise ValueError("Unggah CV dalam format PDF, DOCX, atau TXT")
    if kind == DOCX:
        _check_docx_zip(data)
    return kind


def _check_docx_zip(data: bytes) -> None:
    try:
        with ZipFile(io.BytesIO(data)) as archive:
            expanded = sum(info.file_size for info in archive.infolist())
    except BadZipFile as exc:
        raise ValueError("Berkas DOCX tidak dapat dibaca") from exc
    if expanded > MAX_EXPANDED_BYTES:
        raise ValueError("Berkas DOCX terlalu besar setelah diekstrak")


def extract_text(filename: str, data: bytes) -> str:
    """Plain text from a checked upload. Raises ValueError when nothing usable is found."""
    kind = check_upload(filename, data)
    if kind == PDF:
        text = _pdf_text(data)
    elif kind == DOCX:
        text = _docx_text(data)
    else:
        text = _plain_text(data)
    cleaned = _clean(text)
    if len(cleaned) < MIN_TEXT:
        raise ValueError("Tidak ada teks yang dapat dibaca dari berkas CV")
    return cleaned[:MAX_TEXT]


def _pdf_text(data: bytes) -> str:
    try:
        reader = PdfReader(io.BytesIO(data))
        return "\n".join(page.extract_text() or "" for page in reader.pages)
    except Exception as exc:
        raise ValueError("Berkas PDF tidak dapat dibaca") from exc


def _docx_text(data: bytes) -> str:
    try:
        document = Document(io.BytesIO(data))
    except Exception as exc:
        raise ValueError("Berkas DOCX tidak dapat dibaca") from exc
    parts = [paragraph.text for paragraph in document.paragraphs]
    for table in document.tables:
        for row in table.rows:
            parts.append(" ".join(cell.text for cell in row.cells))
    return "\n".join(parts)


def _plain_text(data: bytes) -> str:
    for encoding in ("utf-8-sig", "utf-8", "latin-1"):
        try:
            return data.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise ValueError("Berkas teks tidak dapat dibaca")


def _clean(text: str) -> str:
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.replace("\r", "\n").split("\n")]
    return "\n".join(line for line in lines if line).strip()


def _tokens(text: str) -> set[str]:
    return {token for token in re.findall(r"[a-z0-9]+", text.lower()) if token not in STOP}


def _found(text: str, phrases: tuple[str, ...]) -> list[str]:
    lowered = text.lower()
    return [phrase for phrase in phrases if phrase in lowered]


def compare(
    *,
    candidate_cv: str,
    assessor_cv: str,
    certification: str,
    candidate_industry: str,
    candidate_years: int,
    assessor_specialization: str,
    assessor_industries: str,
    assessor_certifications: str,
    assessor_years: int,
    assessor_has_cv: bool,
    candidate_has_cv: bool,
) -> dict[str, Any]:
    """Rule-based fit of one assessor CV (or profile) against one candidate CV."""
    assessor_source = (
        assessor_cv
        if assessor_cv.strip()
        else (f"{assessor_specialization} {assessor_industries} {assessor_certifications}")
    )
    candidate_skills = _found(candidate_cv, COMPETENCIES)
    assessor_skills = _found(assessor_source, COMPETENCIES)
    overlap = [skill for skill in candidate_skills if skill in assessor_skills]
    scheme = certification.lower() in assessor_certifications.lower() or (
        certification.lower() in assessor_source.lower()
    )
    industry_hit = candidate_industry.lower() in assessor_industries.lower() or (
        candidate_industry.lower() in assessor_source.lower()
    )
    shared = _tokens(candidate_cv) & _tokens(assessor_source)
    coverage = round(100 * len(shared) / max(1, len(_tokens(candidate_cv))))
    years_gap = assessor_years - candidate_years
    score = min(
        100,
        (25 if scheme else 8)
        + (20 if industry_hit else 6)
        + min(25, len(overlap) * 6)
        + min(15, max(0, years_gap) + 5)
        + min(15, coverage // 4),
    )
    gaps: list[str] = []
    if not scheme:
        gaps.append(f"Sertifikasi {certification} tidak tercantum pada profil atau CV asesor")
    if not industry_hit:
        gaps.append(f"Industri {candidate_industry} kurang terlihat pada pengalaman asesor")
    missing = [skill for skill in candidate_skills if skill not in assessor_skills]
    if missing:
        gaps.append("Kompetensi kandidat yang belum terlihat pada asesor: " + ", ".join(missing))
    if not assessor_has_cv:
        gaps.append("CV asesor belum diunggah; perbandingan memakai data profil asesor")
    if years_gap < 0:
        gaps.append("Pengalaman asesmen lebih pendek daripada pengalaman kandidat")
    experience = (
        f"Asesor memiliki {assessor_years} tahun pengalaman; kandidat {candidate_years} tahun."
    )
    explanation = (
        f"Kecocokan skema {'terpenuhi' if scheme else 'belum terpenuhi'} untuk {certification}. "
        f"{len(overlap)} kompetensi relevan saling beririsan. {experience}"
    )
    if not assessor_has_cv:
        explanation += " CV asesor belum tersedia, jadi analisis memakai data profil."
    return {
        "score": score,
        "scheme_match": scheme,
        "competency_overlap": overlap,
        "experience_summary": experience,
        "gaps": gaps,
        "explanation": explanation,
        "assessor_has_cv": assessor_has_cv,
        "candidate_has_cv": candidate_has_cv,
    }
