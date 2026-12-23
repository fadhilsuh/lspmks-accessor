"""Assessor–candidate CV comparison: rules first, optional model, validated fallback."""

import json
import uuid
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.assessors.models import Assessor
from app.modules.assessors.service import get_assessor
from app.modules.candidates import ai
from app.modules.candidates.models import Candidate
from app.modules.candidates.service import get_candidate
from app.modules.cvs import rules as cv_rules
from app.modules.cvs import service as cvs
from app.modules.cvs.schemas import CvComparisonOut
from app.modules.prompts.rules import system_prompt
from app.modules.prompts.service import instructions_for


async def compare_cvs(
    db: AsyncSession, candidate_id: uuid.UUID, assessor_id: uuid.UUID
) -> CvComparisonOut:
    candidate = await get_candidate(db, candidate_id)
    assessor = await get_assessor(db, assessor_id)
    candidate_file = await cvs.get_file(db, "candidate", candidate.id)
    assessor_file = await cvs.get_file(db, "assessor", assessor.id)
    candidate_cv = candidate_file.extracted_text if candidate_file else candidate.cv_text
    assessor_cv = assessor_file.extracted_text if assessor_file else ""
    fallback = cv_rules.compare(
        candidate_cv=candidate_cv,
        assessor_cv=assessor_cv,
        certification=candidate.certification_selected,
        candidate_industry=candidate.industry,
        candidate_years=candidate.years_experience,
        assessor_specialization=assessor.specialization,
        assessor_industries=assessor.industry_expertise,
        assessor_certifications=assessor.certifications,
        assessor_years=assessor.years_experience,
        assessor_has_cv=assessor_file is not None,
        candidate_has_cv=True,
    )
    judged, engine = await _maybe_model(
        db, candidate, fallback, candidate_cv, assessor_cv, assessor
    )
    return CvComparisonOut(
        candidate_id=candidate.id,
        assessor_id=assessor.id,
        engine=engine,
        score=judged["score"],
        scheme_match=judged["scheme_match"],
        competency_overlap=judged["competency_overlap"],
        experience_summary=judged["experience_summary"],
        gaps=judged["gaps"],
        explanation=judged["explanation"],
        assessor_has_cv=judged["assessor_has_cv"],
        candidate_has_cv=judged["candidate_has_cv"],
    )


async def _maybe_model(
    db: AsyncSession,
    candidate: Candidate,
    fallback: dict[str, Any],
    candidate_cv: str,
    assessor_cv: str,
    assessor: Assessor,
) -> tuple[dict[str, Any], str]:
    if ai.settings.openai_api_key is None:
        return fallback, ai.DETERMINISTIC
    instructions = await instructions_for(db, "cv_comparison")
    payload = {
        "candidate": {
            "certification": candidate.certification_selected,
            "industry": candidate.industry,
            "position": candidate.position,
            "years_experience": candidate.years_experience,
            "cv": candidate_cv,
        },
        "assessor": {
            "specialization": assessor.specialization,
            "industry_expertise": assessor.industry_expertise,
            "certifications": assessor.certifications,
            "years_experience": assessor.years_experience,
            "cv": assessor_cv,
        },
    }
    found = await ai.compare(system_prompt("cv_comparison", instructions), json.dumps(payload))
    if found is None:
        return fallback, ai.FALLBACK
    merged = {
        **fallback,
        **found,
        "assessor_has_cv": fallback["assessor_has_cv"],
        "candidate_has_cv": fallback["candidate_has_cv"],
    }
    return merged, ai.ASSISTED
