import uuid

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from pydantic_core import PydanticCustomError

from app.modules.assessors.models import AssessorAvailability
from app.modules.cvs.schemas import CvFileOut

PHONE_PATTERN = r"^\+?[0-9 ()-]{8,25}$"
CAPACITY_RANGE = "Kapasitas maksimum harus antara 1 dan 1000"


class AssessorIn(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    phone: str = Field(pattern=PHONE_PATTERN)
    specialization: str = Field(min_length=2, max_length=300)
    industry_expertise: str = Field(min_length=2, max_length=300)
    certifications: str = Field(min_length=2, max_length=300)
    years_experience: int = Field(ge=0, le=60)
    location: str = Field(min_length=2, max_length=100)
    availability: AssessorAvailability = "available"
    max_candidates: int = Field(ge=1, le=1000)
    active: bool = True

    @field_validator("email")
    @classmethod
    def lower_email(cls, value: str) -> str:
        return value.lower()

    @field_validator("max_candidates", mode="before")
    @classmethod
    def capacity_in_range(cls, value: object) -> object:
        # Spreadsheet cells arrive as strings; reject out-of-range values in Indonesian
        # before the numeric Field constraints produce an English message.
        if isinstance(value, bool) or value is None or value == "":
            return value
        if isinstance(value, int):
            number = value
        elif isinstance(value, str):
            text = value.strip()
            if not text.lstrip("-").isdigit():
                return value
            number = int(text)
        else:
            return value
        if number < 1 or number > 1000:
            raise PydanticCustomError("capacity", CAPACITY_RANGE)
        return number

    @field_validator("availability", mode="before")
    @classmethod
    def normalize_availability(cls, value: object) -> object:
        # Spreadsheets say "Available" (or the Indonesian word), the API stores a code.
        if not isinstance(value, str):
            return value
        text = value.strip().lower()
        indonesian = {
            "tersedia": "available",
            "terbatas": "limited",
            "tidak tersedia": "unavailable",
        }
        return indonesian.get(text, text)


class AssessorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    email: str
    phone: str
    specialization: str
    industry_expertise: str
    certifications: str
    years_experience: int
    location: str
    availability: AssessorAvailability
    max_candidates: int
    current_candidates: int
    active: bool


class AssessorListOut(BaseModel):
    items: list[AssessorOut]


class AssessorFromCvOut(BaseModel):
    """An assessor created from a CV file, plus the stored CV and extraction engine."""

    assessor: AssessorOut
    cv: CvFileOut
    extraction_engine: str


class AssessorImportOut(BaseModel):
    """An uploaded file, ready for column mapping."""

    id: uuid.UUID
    headers: list[str]
    preview: list[dict[str, str]]
    row_count: int
    fields: list[str]


class ImportMappingIn(BaseModel):
    # assessor field -> column heading in the file
    mapping: dict[str, str]


class ImportErrorOut(BaseModel):
    row: int
    message: str


class ImportValidationOut(BaseModel):
    rows_detected: int
    valid_rows: int
    invalid_rows: int
    duplicates: int
    errors: list[ImportErrorOut]


class ImportResultOut(BaseModel):
    imported: int
