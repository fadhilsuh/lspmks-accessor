import logging

import anyio
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.core import db as core_db
from app.core.settings import settings
from app.modules.assessors.router import router as assessors_router
from app.modules.audit.router import router as audit_router
from app.modules.auth.router import router as auth_router
from app.modules.candidates.router import router as candidates_router
from app.modules.cvs.router import router as cvs_router
from app.modules.dashboard.router import router as dashboard_router
from app.modules.demo.router import router as demo_router
from app.modules.leads.router import router as leads_router
from app.modules.members.router import router as members_router
from app.modules.messaging.router import router as messaging_router
from app.modules.prompts.router import router as prompts_router

# Without this, app INFO logs (mail results) never reach the container log.
logging.basicConfig(level=logging.INFO)

# No CORS middleware: browsers only reach the API through the web app's same-origin /api proxy.
app = FastAPI(
    title="LSP MKS API",
    version="0.1.0",
    # Off in production; the committed openapi.json is dumped from app.openapi() directly.
    openapi_url=None if settings.env == "production" else "/api/v1/openapi.json",
    # Operation ids are the handler names, so the generated web client reads like the API.
    generate_unique_id_function=lambda route: route.name,
)


@app.exception_handler(IntegrityError)
async def integrity_error(_: Request, __: IntegrityError) -> JSONResponse:
    """Two requests raced for a unique value; the loser gets a conflict, not a 500."""
    return JSONResponse({"detail": "Data ini sudah ada. Muat ulang lalu coba lagi."}, 409)


class FieldErrorOut(BaseModel):
    loc: list[str | int]
    msg: str
    type: str


class ErrorOut(BaseModel):
    """Every 4xx body: an HTTPException message, or the field errors of a request 422."""

    detail: str | list[FieldErrorOut]


# "4XX" replaces FastAPI's own 422 entry, so ErrorOut covers validation errors too.
ROUTERS = (
    assessors_router,
    audit_router,
    auth_router,
    candidates_router,
    cvs_router,
    dashboard_router,
    demo_router,
    leads_router,
    members_router,
    messaging_router,
    prompts_router,
)
for router in ROUTERS:
    app.include_router(router, prefix="/api/v1", responses={"4XX": {"model": ErrorOut}})


READY_TIMEOUT_SECONDS = 3


@app.get("/health/live", include_in_schema=False)
async def live() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/health/ready", include_in_schema=False)
async def ready() -> dict[str, str]:
    """Ready only when the database answers, so the platform keeps traffic away until then."""
    try:
        # An unreachable host can hang a connect for minutes; a probe must answer fast.
        with anyio.fail_after(READY_TIMEOUT_SECONDS):
            async with core_db.engine.connect() as connection:
                await connection.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(503, "database unavailable") from exc
    return {"status": "ready"}
