"""Who may change whom. Pure: no I/O, unit-tested in tests/test_members.py.

Together these keep at least one active owner per tenant: only an owner touches an
owner, and nobody changes their own role or status.
"""

from app.core.identity import UserRole

OWNER_ONLY = "Hanya owner yang dapat mengubah atau menetapkan peran owner"
NOT_YOURSELF = "Anda tidak dapat mengubah peran atau status akun sendiri"


def update_error(
    *, actor_role: UserRole, is_self: bool, target_role: UserRole, new_role: UserRole | None
) -> str | None:
    """Why ``actor`` may not change the target member, or None when allowed."""
    if is_self:
        return NOT_YOURSELF
    if actor_role != "owner" and "owner" in (target_role, new_role):
        return OWNER_ONLY
    return None


def invite_error(*, actor_role: UserRole, role: UserRole) -> str | None:
    """Why ``actor`` may not invite someone with ``role``, or None when allowed."""
    if role == "owner" and actor_role != "owner":
        return OWNER_ONLY
    return None
