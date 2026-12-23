"""Deterministic CV profile extraction. Pure: no I/O."""

from __future__ import annotations

import re
from typing import Any

from pydantic import EmailStr, TypeAdapter, ValidationError

EMAIL = TypeAdapter(EmailStr)
# Same shape as assessor/candidate phone fields; kept here so cvs does not import assessors.
PHONE = re.compile(r"^\+?[0-9 ()-]{8,25}$")
EMAIL_FIND = re.compile(r"[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}", re.IGNORECASE)
PHONE_FIND = re.compile(r"(?:\+62|62|0)[\s\-.]?(?:\d[\s\-.]?){8,13}\d|\+\d[\d\s\-().]{7,20}\d")
YEARS_FIND = re.compile(
    r"(\d{1,2})\s*\+?\s*(?:years?|tahun|thn)(?:\s+(?:of\s+)?(?:experience|pengalaman))?",
    re.IGNORECASE,
)
YEARS_LABEL = re.compile(
    r"(?:experience|pengalaman|lama pengalaman)\s*[:\-]?\s*(\d{1,2})",
    re.IGNORECASE,
)
NAME_LINE = re.compile(r"^[A-Za-zÀ-ÿ.'’\-]+(?:\s+[A-Za-zÀ-ÿ.'’\-]+){0,5}$")

CERTIFICATIONS = (
    ("CRMP", ("crmp",)),
    ("CRMA", ("crma",)),
    ("CRMO", ("crmo",)),
    ("Enterprise Risk Management", ("enterprise risk management", "enterprise risk", " erm")),
    (
        "Operational Risk Management",
        ("operational risk management", "operational risk", " orm"),
    ),
)
INDUSTRIES = (
    ("Banking", ("banking", "bank", "perbankan")),
    ("Insurance", ("insurance", "asuransi")),
    ("Manufacturing", ("manufacturing", "manufaktur")),
    ("Government", ("government", "pemerintah", "kementerian", "badan ")),
    ("Energy", ("energy", "energi", "oil", "gas", "mining")),
    ("Fintech", ("fintech", "financial technology")),
)
EDUCATION = (
    ("S3", ("s3", "doktor", "phd", "ph.d", "doctorate")),
    ("S2", ("s2", "magister", "master", "mba", "msc", "m.sc")),
    ("S1", ("s1", "sarjana", "bachelor", "bsc", "b.sc", "s.e", "s.t")),
    ("D3", ("d3", "diploma", "associate")),
)
CITIES = (
    "Jakarta",
    "Bandung",
    "Surabaya",
    "Yogyakarta",
    "Semarang",
    "Medan",
    "Makassar",
    "Balikpapan",
    "Denpasar",
    "Palembang",
    "Bogor",
    "Tangerang",
    "Bekasi",
    "Depok",
)
POSITIONS = (
    "risk manager",
    "head of risk",
    "risk director",
    "risk analyst",
    "internal auditor",
    "compliance manager",
    "compliance analyst",
    "operational risk lead",
    "director of compliance",
    "senior auditor",
    "manajer risiko",
    "kepala risiko",
)
TRAINING = (
    "pelatihan",
    "training",
    "pernah mengikuti",
    "certified",
    "sertifikasi",
    "workshop",
)
UNKNOWN = "Tidak tercantum"
PLACEHOLDER_PHONE = "00000000"


def candidate_from_cv(text: str, filename: str) -> dict[str, Any]:
    """Best-effort candidate fields from CV text; missing values stay empty."""
    shared = _shared(text, filename)
    return {
        **shared,
        "company": _company(text),
        "position": _position(text),
        "education": _education(text),
        "certification_selected": _scheme(text),
        "previous_training": _trained(text),
    }


def assessor_from_cv(text: str, filename: str) -> dict[str, Any]:
    """Best-effort assessor fields from CV text; missing values stay empty."""
    shared = _shared(text, filename)
    certifications = _certification_list(text)
    return {
        **shared,
        "specialization": _specialization(text, certifications),
        "industry_expertise": _industries(text) or shared["industry"],
        "certifications": certifications,
        "location": _location(text),
    }


def normalize_candidate(raw: dict[str, Any], filename: str, text: str) -> dict[str, Any]:
    """Fill every candidate field so CandidateIn can be built without crashing."""
    fallback = candidate_from_cv(text, filename)
    merged = _prefer(raw, fallback)
    email = _email(str(merged.get("email") or ""))
    return {
        "name": _name(str(merged.get("name") or ""), filename, "Kandidat CV"),
        "email": email,
        "phone": _phone(str(merged.get("phone") or "")),
        "company": _text(str(merged.get("company") or ""), UNKNOWN, 200),
        "position": _text(str(merged.get("position") or ""), UNKNOWN, 200),
        "industry": _industry(str(merged.get("industry") or "")),
        "years_experience": _years(merged.get("years_experience")),
        "education": _text(str(merged.get("education") or ""), UNKNOWN, 200),
        "certification_selected": _scheme_value(str(merged.get("certification_selected") or "")),
        "previous_training": bool(merged.get("previous_training")),
        "cv_text": text,
    }


def normalize_assessor(raw: dict[str, Any], filename: str, text: str) -> dict[str, Any]:
    """Fill every assessor field, including the create-form defaults."""
    fallback = assessor_from_cv(text, filename)
    merged = _prefer(raw, fallback)
    email = _email(str(merged.get("email") or ""))
    return {
        "name": _name(str(merged.get("name") or ""), filename, "Asesor CV"),
        "email": email,
        "phone": _phone(str(merged.get("phone") or "")),
        "specialization": _text(str(merged.get("specialization") or ""), UNKNOWN, 300),
        "industry_expertise": _text(
            str(merged.get("industry_expertise") or merged.get("industry") or ""),
            UNKNOWN,
            300,
        ),
        "certifications": _text(str(merged.get("certifications") or ""), UNKNOWN, 300),
        "years_experience": _years(merged.get("years_experience")),
        "location": _text(str(merged.get("location") or ""), UNKNOWN, 100),
        "availability": "available",
        "max_candidates": 10,
        "active": True,
    }


def placeholder_email(token: str) -> str:
    return f"tanpa.email.{token}@cv.example.com"


def _shared(text: str, filename: str) -> dict[str, Any]:
    return {
        "name": _guess_name(text, filename),
        "email": _first_email(text),
        "phone": _first_phone(text),
        "industry": _industry_hit(text),
        "years_experience": _guess_years(text),
    }


def _prefer(primary: dict[str, Any], fallback: dict[str, Any]) -> dict[str, Any]:
    merged = dict(fallback)
    for key, value in primary.items():
        if value in ("", None):
            continue
        merged[key] = value
    return merged


def _guess_name(text: str, filename: str) -> str:
    for line in text.splitlines()[:8]:
        cleaned = re.sub(r"\s+", " ", line).strip(" -•|\t")
        if _looks_like_name(cleaned):
            return cleaned[:160]
    return _name_from_filename(filename)


def _looks_like_name(value: str) -> bool:
    if not (2 <= len(value) <= 80) or "@" in value or any(ch.isdigit() for ch in value):
        return False
    lowered = value.lower()
    if any(word in lowered for word in ("curriculum", "resume", "cv", "daftar riwayat")):
        return False
    return bool(NAME_LINE.match(value))


def _name_from_filename(filename: str) -> str:
    stem = filename.rsplit("/", 1)[-1].rsplit("\\", 1)[-1]
    stem = stem.rsplit(".", 1)[0]
    stem = re.sub(r"[_\-]+", " ", stem)
    stem = re.sub(r"\b(cv|resume|curriculum|vitae)\b", " ", stem, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s+", " ", stem).strip()
    return cleaned[:160]


def _name(value: str, filename: str, default: str) -> str:
    cleaned = re.sub(r"\s+", " ", value).strip()
    if len(cleaned) >= 2:
        return cleaned[:160]
    from_file = _name_from_filename(filename)
    return from_file if len(from_file) >= 2 else default


def _first_email(text: str) -> str:
    found = EMAIL_FIND.search(text)
    return found.group(0).lower() if found else ""


def _email(value: str) -> str:
    try:
        return str(EMAIL.validate_python(value.strip().lower()))
    except ValidationError:
        return ""


def _first_phone(text: str) -> str:
    found = PHONE_FIND.search(text)
    return found.group(0) if found else ""


def _phone(value: str) -> str:
    compact = re.sub(r"[^\d+]", "", value)
    if compact.startswith("00"):
        compact = "+" + compact[2:]
    if compact.startswith("62") and not compact.startswith("+"):
        compact = "+" + compact
    if PHONE.fullmatch(compact):
        return compact
    digits = re.sub(r"\D", "", value)
    if 8 <= len(digits) <= 25:
        return digits
    return PLACEHOLDER_PHONE


def _guess_years(text: str) -> int:
    for pattern in (YEARS_FIND, YEARS_LABEL):
        found = pattern.search(text)
        if found:
            return _years(found.group(1))
    return 0


def _years(value: object) -> int:
    if isinstance(value, bool) or value is None or value == "":
        return 0
    if isinstance(value, int):
        number = value
    elif isinstance(value, float) or (
        isinstance(value, str) and value.strip().lstrip("-").isdigit()
    ):
        number = int(value)
    else:
        return 0
    return max(0, min(60, number))


def _education(text: str) -> str:
    lowered = f" {text.lower()} "
    for label, needles in EDUCATION:
        if any(needle in lowered for needle in needles):
            return label
    return ""


def _industry_hit(text: str) -> str:
    lowered = text.lower()
    for label, needles in INDUSTRIES:
        if any(needle in lowered for needle in needles):
            return label
    return ""


def _industries(text: str) -> str:
    lowered = text.lower()
    found = [label for label, needles in INDUSTRIES if any(n in lowered for n in needles)]
    return ", ".join(found)


def _industry(value: str) -> str:
    hit = _industry_hit(value) if value else ""
    if hit:
        return hit
    cleaned = re.sub(r"\s+", " ", value).strip()
    return cleaned[:100] if len(cleaned) >= 2 else UNKNOWN


def _scheme(text: str) -> str:
    lowered = f" {text.lower()} "
    for label, needles in CERTIFICATIONS:
        if any(needle in lowered for needle in needles):
            return label
    return "CRMO"


def _scheme_value(value: str) -> str:
    allowed = {label for label, _ in CERTIFICATIONS}
    if value in allowed:
        return value
    return _scheme(value)


def _certification_list(text: str) -> str:
    lowered = f" {text.lower()} "
    found = [label for label, needles in CERTIFICATIONS if any(n in lowered for n in needles)]
    return ", ".join(found)


def _company(text: str) -> str:
    labelled = _labelled(text, ("perusahaan", "company", "employer", "organisasi"))
    if labelled:
        return labelled
    match = re.search(
        r"(?:at|di|pada)\s+(PT\.?\s+[A-Z][\w.& ]{1,60}|Bank\s+[A-Z][\w.& ]{1,40})",
        text,
    )
    return match.group(1).strip() if match else ""


def _position(text: str) -> str:
    labelled = _labelled(text, ("jabatan", "position", "title", "posisi"))
    if labelled:
        return labelled
    lowered = text.lower()
    for title in POSITIONS:
        if title in lowered:
            return title.title()
    return ""


def _specialization(text: str, certifications: str) -> str:
    labelled = _labelled(text, ("spesialisasi", "specialization", "keahlian"))
    if labelled:
        return labelled
    if "operational risk" in text.lower() or "risiko operasional" in text.lower():
        return "Operational Risk Management"
    if "enterprise risk" in text.lower() or "manajemen risiko" in text.lower():
        return "Enterprise Risk Management"
    if certifications:
        return certifications.split(",")[0].strip()
    return ""


def _location(text: str) -> str:
    labelled = _labelled(text, ("lokasi", "location", "kota", "city", "domisili"))
    if labelled:
        return labelled
    for city in CITIES:
        if re.search(rf"\b{city}\b", text, re.IGNORECASE):
            return city
    return ""


def _trained(text: str) -> bool:
    lowered = text.lower()
    return any(word in lowered for word in TRAINING)


def _labelled(text: str, labels: tuple[str, ...]) -> str:
    for label in labels:
        match = re.search(rf"{label}\s*[:\-]\s*(.+)", text, re.IGNORECASE)
        if match:
            value = match.group(1).strip()
            if len(value) >= 2:
                return value[:200]
    return ""


def _text(value: str, default: str, limit: int) -> str:
    cleaned = re.sub(r"\s+", " ", value).strip()
    return cleaned[:limit] if len(cleaned) >= 2 else default
