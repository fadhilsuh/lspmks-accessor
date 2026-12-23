import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class CvFileOut(BaseModel):
    """Metadata and extracted text. The original bytes are downloaded separately."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    filename: str
    content_type: str
    size_bytes: int
    extracted_text: str
    uploaded_at: datetime
    uploaded_by_name: str


class CvExtractionOut(BaseModel):
    filename: str
    size_bytes: int
    text: str


class CvComparisonIn(BaseModel):
    assessor_id: uuid.UUID


class CvComparisonOut(BaseModel):
    candidate_id: uuid.UUID
    assessor_id: uuid.UUID
    score: int = Field(ge=0, le=100)
    scheme_match: bool
    competency_overlap: list[str]
    experience_summary: str
    gaps: list[str]
    explanation: str
    engine: str
    assessor_has_cv: bool
    candidate_has_cv: bool
