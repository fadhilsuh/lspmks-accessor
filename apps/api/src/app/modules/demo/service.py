"""The showcase dataset of one company, and resetting back to it."""

from fastapi import HTTPException
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.identity import User
from app.core.settings import settings
from app.modules.activity.models import ActivityLog
from app.modules.activity.service import log
from app.modules.assessors.models import Assessor, ImportBatch
from app.modules.audit.service import audit
from app.modules.candidates import matching, rules
from app.modules.candidates.models import AssessorMatch, Candidate, Lead
from app.modules.cvs.models import CvFile
from app.modules.demo.data import ASSESSOR_CVS, ASSESSORS, CANDIDATES
from app.modules.messaging.models import Action, Campaign, Communication, IncomingMessage

SEEDED_STATUSES = ("new", "ai_qualified", "sent_to_marketing", "interested", "converted")
# Children first.
BUSINESS_TABLES = (
    IncomingMessage,
    Communication,
    Action,
    Campaign,
    Lead,
    ActivityLog,
    AssessorMatch,
    Candidate,
    Assessor,
    ImportBatch,
    CvFile,
)


async def seed_business_data(db: AsyncSession) -> None:
    """20 candidates, 8 assessors, 10 leads and 15 activity records for the bound tenant."""
    assessors = [
        Assessor(
            name=name,
            email=f"assessor{index}@example.com",
            phone=f"62812000000{index - 1:02}",
            specialization=specialization,
            industry_expertise=industries,
            certifications=certifications,
            years_experience=years,
            location=city,
            max_candidates=capacity,
        )
        for index, (
            name,
            specialization,
            industries,
            certifications,
            years,
            city,
            capacity,
        ) in enumerate(ASSESSORS, 1)
    ]
    db.add_all(assessors)
    await db.flush()
    for assessor, text in zip(assessors, ASSESSOR_CVS, strict=True):
        if not text:
            continue
        payload = text.encode()
        db.add(
            CvFile(
                owner_kind="assessor",
                owner_id=assessor.id,
                filename=f"{assessor.name.split()[-1].lower()}-cv.txt",
                content_type="text/plain",
                size_bytes=len(payload),
                content=payload,
                extracted_text=text,
            )
        )
    await db.flush()
    candidates = []
    for index, (name, company, position, industry, years, certification) in enumerate(CANDIDATES):
        candidate = Candidate(
            name=name,
            email=name.lower().replace(" ", ".") + "@example.com",
            phone=f"62813000000{index:02}",
            company=company,
            position=position,
            industry=industry,
            years_experience=years,
            education="S1 Manajemen" if index % 3 else "S2 Manajemen Risiko",
            certification_selected=certification,
            previous_training=index % 3 == 0,
            cv_text=(
                f"{position} with {years} years in {industry}. Experience in risk management, "
                "audit, compliance, enterprise risk and leadership. Led internal controls and "
                "risk reporting across business units."
            ),
        )
        result = rules.screening(candidate)
        candidate.screening_status = result["status"]
        candidate.screening_score = result["score"]
        candidate.intelligence = {
            "screening": result,
            "lead": rules.lead_score(candidate),
            "engine": "Mesin deterministik",
        }
        db.add(candidate)
        candidates.append(candidate)
    await db.flush()
    # Five real assignments give the first assessor 50% load: Andi's match is then 94.
    for candidate in candidates[2:7]:
        candidate.assigned_assessor_id = assessors[0].id
    assessors[0].current_candidates = 5
    await db.flush()
    for candidate in candidates:
        # The dataset is fixed: seeding never calls the model.
        await matching.recalculate(db, candidate, use_llm=False)
    await db.flush()
    await db.execute(delete(ActivityLog))
    for candidate in candidates[1:11]:
        score = rules.lead_score(candidate)
        length = len(candidate.name)
        db.add(
            Lead(
                candidate_id=candidate.id,
                score=score["score"],
                potential=score["potential"],
                recommended_program=score["programs"][0],
                status=SEEDED_STATUSES[length % 5],
                assigned_to="Rani · Marketing" if length % 2 else "",
                suggested_message=rules.outreach_message(candidate, score["programs"][0]),
            )
        )
    for index in range(15):
        candidate = candidates[index // 3]
        action = ("cv_screened", "eligible", "assessor_matched")[index % 3]
        log(db, action, candidate_id=candidate.id, source="ai")
    await db.flush()


async def reset_demo(db: AsyncSession, user: User) -> None:
    """Replaces this company's business records. Accounts and the audit log stay."""
    if not settings.demo_enabled:
        raise HTTPException(403, "Reset demo dinonaktifkan")
    for model in BUSINESS_TABLES:
        # The session adds the tenant filter, so other companies are untouched.
        await db.execute(delete(model))
    db.expunge_all()
    await seed_business_data(db)
    audit(db, "demo.reset", user, str(user.tenant_id))
