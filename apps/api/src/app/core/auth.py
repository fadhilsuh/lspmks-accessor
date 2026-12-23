"""Request authentication: session cookie -> user, plus role checks."""

from collections.abc import Awaitable, Callable
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select

from app.core.db import DB
from app.core.identity import AuthSession, User, UserRole
from app.core.security import hash_token

# The web app's proxy.ts checks for this name too.
SESSION_COOKIE = "session"
INVALID_SESSION = "Sesi tidak valid"
EXPIRED_SESSION = "Sesi telah berakhir. Silakan masuk kembali."


async def current_user(request: Request, db: DB) -> User:
    """Resolve the user behind the session cookie and bind their tenant to ``db``."""
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, INVALID_SESSION)
    # The token is the only thing that identifies the tenant, so this lookup is cross-tenant.
    row = (
        await db.execute(
            select(AuthSession, User)
            .join(User, User.id == AuthSession.user_id)
            .where(AuthSession.token_hash == hash_token(token))
            .execution_options(cross_tenant=True)
        )
    ).first()
    if row is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, INVALID_SESSION)
    auth_session, user = row
    if auth_session.expires_at <= datetime.now(UTC):
        await db.delete(auth_session)
        await db.commit()  # get_db rolls back on the 401 below
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, EXPIRED_SESSION)
    if user.status != "active":
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, INVALID_SESSION)
    db.info["tenant_id"] = user.tenant_id
    return user


CurrentUser = Annotated[User, Depends(current_user)]


def require_role(*roles: UserRole) -> Callable[[User], Awaitable[User]]:
    """Dependency: the current user, or 403 unless their role is one of ``roles``."""

    async def check(user: CurrentUser) -> User:
        if user.role not in roles:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN, "Anda tidak memiliki izin untuk aksi ini"
            )
        return user

    return check


Admin = Annotated[User, Depends(require_role("owner", "admin"))]
