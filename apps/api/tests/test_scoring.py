from app.modules.assessors.models import Assessor
from app.modules.candidates import rules
from app.modules.candidates.models import Candidate

ANDI = Candidate(
    name="Andi Pratama",
    position="Risk Manager",
    company="Bank Nusantara",
    industry="Banking",
    years_experience=8,
    certification_selected="CRMP",
    previous_training=True,
    cv_text="Experience in risk management, audit, compliance, enterprise risk and leadership.",
)


def test_screening_and_lead_scores_match_the_original_formulas() -> None:
    assert rules.screening(ANDI)["score"] == 92
    assert rules.screening(ANDI)["status"] == "eligible"
    assert rules.lead_score(ANDI)["score"] == 87
    assert rules.lead_score(ANDI)["potential"] == "high"


def test_match_score_adds_the_six_dimensions() -> None:
    assessor = Assessor(
        specialization="Enterprise Risk Management",
        industry_expertise="Banking, Insurance",
        certifications="CRMP, CRMA",
        years_experience=15,
        availability="available",
        max_candidates=10,
        current_candidates=5,
    )
    result = rules.match_score(ANDI, assessor)
    assert result["capacity_score"] == 5
    assert result["score"] == 94


def test_an_inexperienced_profile_is_not_eligible() -> None:
    junior = Candidate(
        name="Citra",
        position="Risk Intern",
        company="Bank",
        industry="Banking",
        years_experience=1,
        certification_selected="CRMP",
        previous_training=False,
        cv_text="One year of risk management internship experience.",
    )
    assert rules.screening(junior)["status"] == "not_eligible"
