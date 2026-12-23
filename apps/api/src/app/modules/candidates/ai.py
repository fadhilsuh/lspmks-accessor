"""Optional OpenAI calls: assessor scoring, screening explanation and CV comparison.

Without a key, or on any provider problem, the deterministic rules answer instead.
No names or contact details are sent for assessor scoring.
"""

import json
import logging

import httpx
from pydantic import BaseModel, Field

from app.core.settings import settings
from app.modules.prompts.rules import DEFAULTS, system_prompt

logger = logging.getLogger(__name__)

DETERMINISTIC = "Mesin deterministik"
ASSISTED = "Dibantu OpenAI"
FALLBACK = "Cadangan deterministik"

PROMPT = DEFAULTS["screening_explanation"]
MATCH_PROMPT = DEFAULTS["assessor_fit"]


class Assessment(BaseModel):
    """The model's judgement of one assessor; out-of-range scores reject the whole reply."""

    ref: int
    specialization_score: int = Field(ge=0, le=30)
    industry_score: int = Field(ge=0, le=20)
    certification_score: int = Field(ge=0, le=20)
    experience_score: int = Field(ge=0, le=10)
    reasoning: str = Field(min_length=1, max_length=1000)


class Assessments(BaseModel):
    matches: list[Assessment]


class CvJudgement(BaseModel):
    """Structured CV comparison; a broken reply is discarded in favour of the rules."""

    score: int = Field(ge=0, le=100)
    scheme_match: bool
    competency_overlap: list[str] = Field(max_length=20)
    experience_summary: str = Field(min_length=1, max_length=1000)
    gaps: list[str] = Field(max_length=20)
    explanation: str = Field(min_length=1, max_length=2000)


async def _complete(system: str, user: str, **options: object) -> str | None:
    """The model's reply, or None on any provider problem."""
    assert settings.openai_api_key is not None  # noqa: S101 - callers check it
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings.openai_api_key.get_secret_value()}"},
                json={
                    "model": settings.openai_model,
                    "temperature": 0,
                    "messages": [
                        {"role": "system", "content": system},
                        {"role": "user", "content": user},
                    ],
                    **options,
                },
            )
            response.raise_for_status()
            return str(response.json()["choices"][0]["message"]["content"])
    except httpx.HTTPError, ValueError, KeyError, IndexError, TypeError:
        logger.warning("OpenAI call failed; using the deterministic result")
        return None


async def narrative(fallback: str, instructions: str | None = None) -> tuple[str, str]:
    """(explanation, engine label). Any provider problem returns ``fallback``."""
    if settings.openai_api_key is None:
        return fallback, DETERMINISTIC
    system = system_prompt("screening_explanation", instructions or PROMPT)
    reply = await _complete(system, fallback)
    return (reply, ASSISTED) if reply else (fallback, FALLBACK)


async def assess(
    candidate: dict, assessors: list[dict], instructions: str | None = None
) -> list[Assessment] | None:
    """One judgement per assessor, in the order given; None means use the rules."""
    if settings.openai_api_key is None or not assessors:
        return None
    payload = {
        "candidate": candidate,
        "assessors": [{"ref": ref, **item} for ref, item in enumerate(assessors)],
    }
    system = system_prompt("assessor_fit", instructions or MATCH_PROMPT)
    reply = await _complete(system, json.dumps(payload), response_format={"type": "json_object"})
    if reply is None:
        return None
    try:
        found = {item.ref: item for item in Assessments.model_validate_json(reply).matches}
        return [found[ref] for ref in range(len(assessors))]
    except ValueError, KeyError:
        logger.warning("OpenAI returned an unusable assessment; using the rules")
        return None


async def compare(system: str, user: str) -> dict | None:
    """Parsed CV comparison, or None so the caller uses the rules."""
    if settings.openai_api_key is None:
        return None
    reply = await _complete(system, user, response_format={"type": "json_object"})
    if reply is None:
        return None
    try:
        judged = CvJudgement.model_validate_json(reply)
    except ValueError:
        logger.warning("OpenAI returned an unusable CV comparison; using the rules")
        return None
    return judged.model_dump()
