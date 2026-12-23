from datetime import UTC, datetime, timedelta

from fastapi import BackgroundTasks, HTTPException, Response, status
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import SESSION_COOKIE
from app.core.identity import AuthSession, Tenant, User
from app.core.mailer import send_email
from app.core.security import (
    hash_password,
    hash_token,
    needs_rehash,
    new_token,
    password_policy_error,
    verify_password,
)
from app.core.settings import settings
from app.modules.audit.service import audit
from app.modules.auth.models import LoginAttempt, PasswordReset
from app.modules.auth.schemas import (
    AcceptInviteIn,
    ChangePasswordIn,
    InvitePreviewOut,
    LoginIn,
    MeOut,
    ResetPasswordIn,
    ResetPreviewOut,
    SignupIn,
    TenantOut,
)
from app.modules.members import service as members
from app.modules.members.models import Invitation
from app.modules.members.schemas import UserOut

# Sessions expire after this absolute lifetime (no idle timeout).
SESSION_TTL = timedelta(hours=12)
# Login throttling: block an email after too many failures inside the window.
LOGIN_MAX_ATTEMPTS = 5
LOGIN_ATTEMPT_WINDOW = timedelta(minutes=15)
RESET_TTL = timedelta(hours=1)
# Before the tenant is known (login, tokens) every lookup is explicitly cross-tenant.
CROSS_TENANT = {"cross_tenant": True}

INVALID_LOGIN = "Email atau kata sandi salah"
INVITE_NOT_FOUND = "Undangan tidak ditemukan"
INVITE_EXPIRED = "Undangan sudah kedaluwarsa. Minta admin mengirim undangan baru."
INVITE_USED = "Undangan sudah dipakai. Masuk dengan email dan kata sandi Anda."
RESET_NOT_FOUND = "Tautan atur ulang tidak valid"
RESET_GONE = "Tautan atur ulang sudah tidak berlaku"

_dummy_hash: str | None = None


async def dummy_hash() -> str:
    """A real hash to verify against for unknown emails, so timing does not reveal them."""
    global _dummy_hash
    if _dummy_hash is None:
        _dummy_hash = await hash_password(new_token())
    return _dummy_hash


def set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        SESSION_COOKIE,
        token,
        httponly=True,
        samesite="lax",
        secure=settings.env == "production",
        max_age=int(SESSION_TTL.total_seconds()),
        path="/",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(SESSION_COOKIE, path="/")


def check_password_policy(password: str) -> None:
    error = password_policy_error(password)
    if error:
        raise HTTPException(422, error)


async def user_by_email(db: AsyncSession, email: str) -> User | None:
    return await db.scalar(
        select(User).where(func.lower(User.email) == email).execution_options(**CROSS_TENANT)
    )


def create_session(db: AsyncSession, user: User) -> str:
    """A new session for ``user``; returns the token for the cookie (only its hash is stored)."""
    token = new_token()
    db.add(
        AuthSession(
            token_hash=hash_token(token),
            user_id=user.id,
            expires_at=datetime.now(UTC) + SESSION_TTL,
        )
    )
    return token


async def me(db: AsyncSession, user: User) -> MeOut:
    tenant = await db.get_one(Tenant, user.tenant_id)
    return MeOut(user=UserOut.model_validate(user), tenant=TenantOut.model_validate(tenant))


# --- Signup and login ---


async def signup(db: AsyncSession, payload: SignupIn) -> tuple[MeOut, str]:
    """A new company: its tenant and its owner, signed in."""
    email = payload.email.strip().lower()
    check_password_policy(payload.password)
    if await members.email_taken(db, email):
        raise HTTPException(409, members.EMAIL_TAKEN)
    tenant = Tenant(name=payload.company_name.strip())
    db.add(tenant)
    await db.flush()
    db.info["tenant_id"] = tenant.id
    owner = User(
        name=payload.name.strip(),
        email=email,
        role="owner",
        password_hash=await hash_password(payload.password),
    )
    db.add(owner)
    await db.flush()
    token = create_session(db, owner)
    audit(db, "auth.signup", owner, str(tenant.id))
    return await me(db, owner), token


async def raise_if_locked_out(db: AsyncSession, email: str, message: str) -> None:
    """Password guesses per email, shared by login and change-password."""
    failures = await db.scalar(
        select(func.count())
        .select_from(LoginAttempt)
        .where(
            LoginAttempt.email == email,
            LoginAttempt.attempted_at > datetime.now(UTC) - LOGIN_ATTEMPT_WINDOW,
        )
        .execution_options(**CROSS_TENANT)
    )
    if (failures or 0) >= LOGIN_MAX_ATTEMPTS:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, message)


async def record_failed_attempt(db: AsyncSession, email: str) -> None:
    db.add(LoginAttempt(email=email))
    await db.commit()  # keep the failure: get_db rolls back on the error the caller raises


async def clear_failed_attempts(db: AsyncSession, email: str) -> None:
    await db.execute(
        delete(LoginAttempt).where(LoginAttempt.email == email).execution_options(**CROSS_TENANT)
    )


async def login(db: AsyncSession, payload: LoginIn) -> tuple[MeOut, str]:
    email = payload.email.strip().lower()
    await raise_if_locked_out(
        db, email, "Terlalu banyak percobaan masuk. Coba lagi dalam beberapa menit."
    )
    user = await user_by_email(db, email)
    # Always verify against a real hash, then give every failure the same error.
    reference_hash = user.password_hash if user else await dummy_hash()
    password_ok = await verify_password(payload.password, reference_hash)
    if user is None or not password_ok or user.status != "active":
        await record_failed_attempt(db, email)
        raise HTTPException(401, INVALID_LOGIN)
    db.info["tenant_id"] = user.tenant_id
    await clear_failed_attempts(db, email)
    if needs_rehash(user.password_hash):
        user.password_hash = await hash_password(payload.password)
    token = create_session(db, user)
    audit(db, "auth.login", user, str(user.id))
    return await me(db, user), token


async def logout(db: AsyncSession, user: User, token: str) -> None:
    await db.execute(delete(AuthSession).where(AuthSession.token_hash == hash_token(token)))
    audit(db, "auth.logout", user, str(user.id))


# --- Invitations (created in members) ---


async def open_invitation(db: AsyncSession, token: str) -> tuple[Invitation, str]:
    """The invitation behind ``token`` and its company name; 404 unknown, 410 used or expired."""
    row = (
        await db.execute(
            select(Invitation, Tenant.name)
            .join(Tenant, Tenant.id == Invitation.tenant_id)
            .where(Invitation.token_hash == hash_token(token))
            .execution_options(**CROSS_TENANT)
        )
    ).first()
    if row is None:
        raise HTTPException(404, INVITE_NOT_FOUND)
    invitation, company = row
    if invitation.accepted_at:
        raise HTTPException(410, INVITE_USED)
    if invitation.expires_at <= datetime.now(UTC):
        raise HTTPException(410, INVITE_EXPIRED)
    db.info["tenant_id"] = invitation.tenant_id
    return invitation, company


async def preview_invite(db: AsyncSession, token: str) -> InvitePreviewOut:
    invitation, company = await open_invitation(db, token)
    inviter = await db.get(User, invitation.invited_by)
    return InvitePreviewOut(
        email=invitation.email,
        name=invitation.name,
        company=company,
        role=invitation.role,
        invited_by=inviter.name if inviter else None,
        expires_at=invitation.expires_at,
    )


async def accept_invite(db: AsyncSession, payload: AcceptInviteIn) -> tuple[MeOut, str]:
    invitation, _ = await open_invitation(db, payload.token)
    check_password_policy(payload.password)
    if await user_by_email(db, invitation.email):
        raise HTTPException(409, members.EMAIL_TAKEN)
    user = User(
        name=(payload.name or invitation.name).strip(),
        email=invitation.email,
        role=invitation.role,
        password_hash=await hash_password(payload.password),
    )
    db.add(user)
    await db.flush()
    invitation.accepted_at = datetime.now(UTC)
    token = create_session(db, user)
    audit(db, "invite.accepted", user, invitation.email)
    return await me(db, user), token


# --- Passwords ---


async def forgot_password(db: AsyncSession, email: str, background_tasks: BackgroundTasks) -> None:
    """Same answer whether or not the account exists; the email goes out after the commit."""
    email = email.strip().lower()
    user = await user_by_email(db, email)
    if user is None or user.status != "active":
        return
    db.info["tenant_id"] = user.tenant_id
    token = new_token()
    db.add(
        PasswordReset(
            token_hash=hash_token(token),
            user_id=user.id,
            expires_at=datetime.now(UTC) + RESET_TTL,
        )
    )
    reset_url = members.app_url(f"/reset-password?token={token}")
    background_tasks.add_task(
        send_email,
        email,
        "Atur ulang kata sandi",
        (
            f"Halo {user.name},\n\n"
            f"Gunakan tautan ini untuk mengatur ulang kata sandi: {reset_url}\n"
            "Tautan berlaku 1 jam. Abaikan email ini jika Anda tidak memintanya.\n"
        ),
        kind="password_reset",
    )
    audit(db, "auth.password_reset_requested", user, str(user.id))


async def open_reset(db: AsyncSession, token: str) -> tuple[PasswordReset, User]:
    """The usable reset behind ``token`` and its user; 404 unknown, 410 used or expired."""
    reset = await db.scalar(
        select(PasswordReset)
        .where(PasswordReset.token_hash == hash_token(token))
        .execution_options(**CROSS_TENANT)
    )
    if reset is None:
        raise HTTPException(404, RESET_NOT_FOUND)
    if reset.used_at or reset.expires_at <= datetime.now(UTC):
        raise HTTPException(410, RESET_GONE)
    db.info["tenant_id"] = reset.tenant_id
    user = await db.get(User, reset.user_id)
    if user is None or user.status != "active":
        raise HTTPException(404, RESET_NOT_FOUND)
    return reset, user


async def preview_reset(db: AsyncSession, token: str) -> ResetPreviewOut:
    _, user = await open_reset(db, token)
    return ResetPreviewOut(email=user.email)


async def reset_password(db: AsyncSession, payload: ResetPasswordIn) -> tuple[MeOut, str]:
    reset, user = await open_reset(db, payload.token)
    check_password_policy(payload.password)
    user.password_hash = await hash_password(payload.password)
    reset.used_at = datetime.now(UTC)
    # The lockout message offers a reset as the way out, so it must lift the lock.
    await clear_failed_attempts(db, user.email.lower())
    await members.revoke_sessions(db, user.id)
    token = create_session(db, user)
    audit(db, "auth.password_reset", user, str(user.id))
    return await me(db, user), token


async def change_password(
    db: AsyncSession, user: User, token: str, payload: ChangePasswordIn
) -> None:
    email = user.email.lower()
    await raise_if_locked_out(
        db, email, "Terlalu banyak percobaan. Coba lagi dalam beberapa menit."
    )
    if not await verify_password(payload.current_password, user.password_hash):
        await record_failed_attempt(db, email)
        # 422, not 401: the session is valid; 401 makes the web client sign the user out.
        raise HTTPException(422, "Kata sandi saat ini salah")
    await clear_failed_attempts(db, email)
    if payload.new_password == payload.current_password:
        raise HTTPException(422, "Kata sandi baru harus berbeda dari kata sandi lama")
    check_password_policy(payload.new_password)
    user.password_hash = await hash_password(payload.new_password)
    # Sign out other devices; keep the current session.
    await members.revoke_sessions(db, user.id, keep_token_hash=hash_token(token))
    audit(db, "auth.password_changed", user, str(user.id))
