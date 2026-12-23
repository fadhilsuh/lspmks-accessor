from fastapi import APIRouter

from app.core.auth import Admin
from app.core.db import DB
from app.modules.audit import service
from app.modules.audit.schemas import AuditLogListOut, AuditLogOut

router = APIRouter(tags=["audit"])


@router.get("/audit-logs")
async def list_audit_logs(db: DB, _: Admin) -> AuditLogListOut:
    logs = await service.list_audit_logs(db)
    return AuditLogListOut(items=[AuditLogOut.model_validate(log) for log in logs])
