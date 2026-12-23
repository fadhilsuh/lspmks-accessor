import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.modules.assessors.schemas import PHONE_PATTERN, AssessorOut
from app.modules.candidates.models import (
    Certification,
    Channel,
    LeadPotential,
    LeadStatus,
    ScreeningStatus,
)
from app.modules.cvs.schemas import CvFileOut


class CandidateIn(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    phone: str = Field(pattern=PHONE_PATTERN)
    company: str = Field(min_length=2, max_length=200)
    position: str = Field(min_length=2, max_length=200)
    industry: str = Field(min_length=2, max_length=100)
    years_experience: int = Field(ge=0, le=60)
    education: str = Field(min_length=2, max_length=200)
    certification_selected: Certification
    cv_text: str = Field(min_length=20, max_length=50000)
    previous_training: bool = False

    @field_validator("email")
    @classmethod
    def lower_email(cls, value: str) -> str:
        return value.lower()


class ScreeningOut(BaseModel):
    score: int
    status: ScreeningStatus
    matched: list[str]
    weak: list[str]
    reasoning: str
    skills: list[str]
    managerial: bool


class ScorePartOut(BaseModel):
    label: str
    points: int
    max: int


class LeadScoreOut(BaseModel):
    score: int
    potential: LeadPotential
    breakdown: list[ScorePartOut]
    programs: list[str]
    summary: str


class LeadRecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    candidate_id: uuid.UUID
    score: int
    potential: LeadPotential
    recommended_program: str
    status: LeadStatus
    assigned_to: str
    suggested_message: str
    channel: Channel
    created_at: datetime


class MatchOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    assessor_id: uuid.UUID
    score: int
    specialization_score: int
    industry_score: int
    certification_score: int
    experience_score: int
    availability_score: int
    capacity_score: int
    reasoning: str
    assessor: AssessorOut


class CandidateOut(BaseModel):
    id: uuid.UUID
    name: str
    email: str
    phone: str
    company: str
    position: str
    industry: str
    years_experience: int
    education: str
    certification_selected: Certification
    previous_training: bool
    cv_text: str
    cv_file: CvFileOut | None
    screening_status: ScreeningStatus
    screening_score: int
    screening: ScreeningOut | None
    lead_score: LeadScoreOut | None
    engine: str
    matches: list[MatchOut]
    assessor: AssessorOut | None
    lead: LeadRecordOut | None


class CandidateListOut(BaseModel):
    items: list[CandidateOut]


class CandidateFromCvOut(BaseModel):
    """A candidate created from a CV file, plus the engine that read the profile."""

    candidate: CandidateOut
    extraction_engine: str


class MatchSummaryOut(BaseModel):
    assessor_id: uuid.UUID
    score: int
    assessor: AssessorOut


class MatchingRowOut(BaseModel):
    """One line of the matching review list: no CV and no detailed explanations."""

    id: uuid.UUID
    name: str
    company: str
    certification_selected: Certification
    assessor: AssessorOut | None
    matches: list[MatchSummaryOut]
    calculated_at: datetime | None
    stale: bool


class MatchingListOut(BaseModel):
    items: list[MatchingRowOut]
    total: int
    page: int
    page_size: int


class AssignmentIn(BaseModel):
    assessor_id: uuid.UUID


class AssessorStatisticsOut(BaseModel):
    matched: int
    average: int
    top_industry: str | None
    top_certification: str | None


class AssignedCandidateOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    company: str
    certification_selected: Certification


class AssessorDetailOut(BaseModel):
    assessor: AssessorOut
    candidates: list[AssignedCandidateOut]
    statistics: AssessorStatisticsOut
    cv: CvFileOut | None
