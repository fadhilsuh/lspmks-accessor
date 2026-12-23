import uuid
from collections.abc import Sequence
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.identity import AuthSession, Tenant, User
from app.core.mailer import send_email
from app.core.security import hash_token, new_token
from app.core.settings import settings
from app.modules.audit.service import audit
from app.modules.members import rules
from app.modules.members.models import Invitation
from app.modules.members.schemas import InviteIn, InviteOut, MemberUpdateIn

INVITE_TTL = timedelta(days=7)
NOT_FOUND = "Anggota tidak ditemukan"
EMAIL_TAKEN = "Email sudah digunakan"


def app_url(path: str) -> str:
    return f"{settings.base_url.rstrip('/')}{path}"


async def email_taken(db: AsyncSession, email: str) -> bool:
    """An email is unique across tenants, counting pending invitations."""
    needle = email.strip().lower()
    user = await db.scalar(
        select(User.id).where(func.lower(User.email) == needle).execution_options(cross_tenant=True)
    )
    if user is not None:
        return True
    invitation = await db.scalar(
        select(Invitation.token_hash)
        .where(
            func.lower(Invitation.email) == needle,
            Invitation.accepted_at.is_(None),
            Invitation.expires_at > datetime.now(UTC),
        )
        .execution_options(cross_tenant=True)
    )
    return invitation is not None


async def revoke_sessions(
    db: AsyncSession, user_id: uuid.UUID, *, keep_token_hash: str | None = None
) -> None:
    """End every session of a user, optionally keeping the current one."""
    query = delete(AuthSession).where(AuthSession.user_id == user_id)
    if keep_token_hash is not None:
        query = query.where(AuthSession.token_hash != keep_token_hash)
    await db.execute(query)


async def list_members(db: AsyncSession) -> Sequence[User]:
    return (await db.scalars(select(User).order_by(User.name, User.id))).all()


async def update_member(
    db: AsyncSession, actor: User, member_id: uuid.UUID, payload: MemberUpdateIn
) -> User:
    member = await db.get(User, member_id)
    if member is None:
        raise HTTPException(404, NOT_FOUND)
    error = rules.update_error(
        actor_role=actor.role,
        is_self=member.id == actor.id,
        target_role=member.role,
        new_role=payload.role,
    )
    if error:
        raise HTTPException(403, error)
    if payload.role is not None and payload.role != member.role:
        member.role = payload.role
        audit(db, "member.role_changed", actor, str(member.id))
    if payload.status is not None and payload.status != member.status:
        member.status = payload.status
        if payload.status != "active":
            # A suspended account must lose its sessions now, not when they expire.
            await revoke_sessions(db, member.id)
        audit(db, "member.status_changed", actor, str(member.id))
    return member


async def create_invite(db: AsyncSession, actor: User, payload: InviteIn) -> InviteOut:
    """Commits before sending: the invitation stays even when the email fails."""
    error = rules.invite_error(actor_role=actor.role, role=payload.role)
    if error:
        raise HTTPException(403, error)
    email = payload.email.strip().lower()
    if await email_taken(db, email):
        raise HTTPException(409, EMAIL_TAKEN)
    token = new_token()
    invitation = Invitation(
        token_hash=hash_token(token),
        email=email,
        name=payload.name.strip(),
        role=payload.role,
        invited_by=actor.id,
        expires_at=datetime.now(UTC) + INVITE_TTL,
    )
    db.add(invitation)
    audit(db, "invite.created", actor, email)
    company = (await db.get_one(Tenant, actor.tenant_id)).name
    # The response reports email_status, so the email is awaited here instead of a
    # BackgroundTask, and it must only go out for a saved invitation.
    await db.commit()
    invite_url = app_url(f"/invite?token={token}")
    ok = await send_email(
        email,
        f"Undangan bergabung dengan {company}",
        (
            f"Halo {invitation.name},\n\n"
            f"{actor.name} mengundang Anda bergabung dengan {company}.\n"
            f"Aktifkan akun: {invite_url}\n"
            "Undangan berlaku 7 hari.\n"
        ),
        kind="invite",
    )
    if not ok:
        audit(db, "invite.email_failed", actor, email)
    return InviteOut(
        email=email,
        expires_at=invitation.expires_at,
        invite_url=invite_url,
        email_status="sent" if ok else "failed",
    )
