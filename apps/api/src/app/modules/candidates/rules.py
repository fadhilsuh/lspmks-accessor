"""Deterministic, inspectable scoring. Pure: no I/O, unit-tested in tests/test_scoring.py."""

from typing import Any

from app.modules.assessors.models import Assessor
from app.modules.candidates.models import Candidate, LeadPotential

PROGRAMS = {
    "CRMO": "Certified Risk Management Professional",
    "CRMP": "Advanced Enterprise Risk Management",
    "CRMA": "Risk Leadership Program",
    "Enterprise Risk Management": "Risk Leadership Program",
    "Operational Risk Management": "Enterprise Risk Management Advanced",
}
FALLBACK_PROGRAM = "Enterprise Risk Management Advanced"
SENIOR_TITLES = ("manager", "head", "director", "chief", "lead")
SCREENED_INDUSTRIES = (
    "Banking",
    "Insurance",
    "Fintech",
    "Energy",
    "Manufacturing",
    "Government",
)
INDUSTRY_LABELS = {
    "Banking": "perbankan",
    "Insurance": "asuransi",
    "Fintech": "fintech",
    "Energy": "energi",
    "Manufacturing": "manufaktur",
    "Government": "pemerintahan",
}
SKILLS = ("Risk management", "Audit", "Leadership", "Compliance", "Enterprise risk")


def industry_label(industry: str) -> str:
    return INDUSTRY_LABELS.get(industry, industry.lower())


def is_senior(position: str) -> bool:
    return any(title in position.lower() for title in SENIOR_TITLES)


def screening(candidate: Candidate) -> dict[str, Any]:
    text = candidate.cv_text.lower()
    senior = is_senior(candidate.position)
    risk = any(word in text for word in ("risk", "risiko", "audit"))
    relevant = candidate.industry in SCREENED_INDUSTRIES
    experienced = candidate.years_experience >= (
        5 if candidate.certification_selected in ("CRMP", "CRMA") else 2
    )
    checks = {
        "Pengalaman manajemen risiko": risk,
        "Paparan manajerial": senior,
        "Industri relevan": relevant,
        "Pengalaman minimum terpenuhi": experienced,
    }
    score = min(
        100,
        (30 if risk else 0)
        + (20 if senior else 10)
        + (15 if relevant else 5)
        + min(25, candidate.years_experience * 3)
        + (3 if candidate.previous_training else 0),
    )
    eligible = score >= 65 and experienced and risk
    weak = [label for label, met in checks.items() if not met]
    if "operational" not in text:
        weak.append("Bukti kerangka risiko operasional masih terbatas")
    verdict = (
        "Profil memenuhi persyaratan pengalaman dan paparan risiko."
        if eligible
        else "Profil memerlukan tambahan pengalaman atau bukti sebelum sertifikasi."
    )
    return {
        "score": score,
        "status": "eligible" if eligible else "not_eligible",
        "matched": [label for label, met in checks.items() if met],
        "weak": weak,
        "reasoning": (
            f"{candidate.name} memiliki pengalaman {candidate.years_experience} tahun di industri "
            f"{industry_label(candidate.industry)} dengan jabatan {candidate.position}. {verdict}"
        ),
        "skills": [skill for skill in SKILLS if skill.lower() in text],
        "managerial": senior,
    }


def potential_of(score: int) -> LeadPotential:
    return "high" if score >= 70 else "medium" if score >= 40 else "low"


def lead_score(candidate: Candidate) -> dict[str, Any]:
    program = PROGRAMS.get(candidate.certification_selected)
    core_finance = candidate.industry in ("Banking", "Insurance", "Fintech")
    parts = [
        ("Senioritas", 25 if is_senior(candidate.position) else 12, 25),
        ("Relevansi industri", 20 if core_finance else 14, 20),
        ("Lama pengalaman", int(min(15, candidate.years_experience * 1.5)), 15),
        ("Progresi sertifikasi", 20 if program else 10, 20),
        ("Profil perusahaan", 5 if candidate.company.strip() else 0, 10),
        ("Pelatihan sebelumnya", 5 if candidate.previous_training else 0, 10),
    ]
    score = sum(points for _, points, _ in parts)
    return {
        "score": score,
        "potential": potential_of(score),
        "breakdown": [{"label": name, "points": p, "max": m} for name, p, m in parts],
        "programs": [
            program or FALLBACK_PROGRAM,
            "Operational Risk Management",
            "Risk Leadership Program",
        ],
        "summary": (
            f"{candidate.position} di industri {industry_label(candidate.industry)} dengan "
            f"pengalaman {candidate.years_experience} tahun. Langkah lanjutan yang relevan: "
            f"{program or 'Enterprise Risk Management'}."
        ),
    }


def _listed(value: str) -> list[str]:
    return [item.strip().lower() for item in value.split(",")]


def match_score(candidate: Candidate, assessor: Assessor) -> dict[str, Any]:
    operational = candidate.certification_selected in ("CRMO", "Operational Risk Management")
    target = "operational" if operational else "enterprise"
    open_places = assessor.max_candidates - assessor.current_candidates
    parts = {
        "specialization_score": 30 if target in assessor.specialization.lower() else 18,
        "industry_score": 20
        if candidate.industry.lower() in _listed(assessor.industry_expertise)
        else 5,
        "certification_score": 20
        if candidate.certification_selected.lower() in _listed(assessor.certifications)
        else 8,
        "experience_score": min(10, round(assessor.years_experience * 0.6)),
        "availability_score": 10 if assessor.availability == "available" else 5,
        "capacity_score": max(0, round(10 * open_places / assessor.max_candidates)),
    }
    return {
        **parts,
        "score": sum(parts.values()),
        "reasoning": (
            f"Keahlian {assessor.specialization}; industri: {assessor.industry_expertise}; "
            f"{assessor.years_experience} tahun pengalaman asesmen; {open_places} slot tersedia."
        ),
    }


def outreach_message(candidate: Candidate, program: str) -> str:
    return (
        f"Halo {candidate.name},\n\n"
        f"Berdasarkan pengalaman Anda sebagai {candidate.position} di industri "
        f"{industry_label(candidate.industry)} dan minat pada {candidate.certification_selected}, "
        f"program {program} dapat menjadi tahapan pengembangan kompetensi berikutnya.\n\n"
        "Apakah Anda tertarik mendapatkan informasi lebih lanjut?\n\n"
        "Salam,\nTim Sertifikasi & Pengembangan Kompetensi"
    )
