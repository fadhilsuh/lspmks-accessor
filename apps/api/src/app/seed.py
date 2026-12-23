"""Demo company: ``python -m app.seed [--if-empty]`` (``just seed``).

Refused when ``APP_ENV=production``: the demo accounts share a public password.
``--if-empty`` seeds only when there are no tenants yet.
"""

import argparse
import asyncio

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import db as core_db
from app.core.identity import Tenant, User
from app.core.security import hash_password
from app.core.settings import settings
from app.modules.items.models import Item

DEMO_PASSWORD = "Demo@123!"  # noqa: S105 - public demo password, never seeded in production
# (name, email, role)
PEOPLE = [
    ("Olivia Owner", "owner@demo.test", "owner"),
    ("Adi Admin", "admin@demo.test", "admin"),
    ("Maya Member", "member@demo.test", "member"),
]
# (title, status, creator email)
ITEMS = [
    ("Siapkan presentasi klien", "doing", "owner@demo.test"),
    ("Rapikan daftar kontak", "todo", "admin@demo.test"),
    ("Kirim proposal", "done", "member@demo.test"),
    ("Tinjau anggaran Q4", "todo", "member@demo.test"),
]

_password_hash: str | None = None


async def demo_password_hash() -> str:
    """Argon2 is slow on purpose: hash the shared demo password once per process."""
    global _password_hash
    if _password_hash is None:
        _password_hash = await hash_password(DEMO_PASSWORD)
    return _password_hash


async def seed_demo(session: AsyncSession) -> Tenant:
    """Insert the demo company and bind its tenant to ``session``; the caller commits."""
    tenant = Tenant(name="PT Contoh Demo")
    session.add(tenant)
    await session.flush()
    session.info["tenant_id"] = tenant.id
    password_hash = await demo_password_hash()
    users = {
        email: User(name=name, email=email, role=role, password_hash=password_hash)
        for name, email, role in PEOPLE
    }
    session.add_all(users.values())
    await session.flush()
    session.add_all(
        Item(title=title, status=status, created_by=users[email].id)
        for title, status, email in ITEMS
    )
    await session.flush()
    return tenant


async def run(*, if_empty: bool) -> bool:
    """Seed in its own transaction; returns False when skipped by ``if_empty``."""
    if settings.env == "production":
        raise SystemExit("Refusing to seed demo accounts with APP_ENV=production.")
    async with core_db.SessionLocal() as session:
        if if_empty:
            existing = await session.scalar(
                select(Tenant.id).limit(1).execution_options(cross_tenant=True)
            )
            if existing is not None:
                return False
        await seed_demo(session)
        await session.commit()
    return True


async def _main(*, if_empty: bool) -> bool:
    try:
        return await run(if_empty=if_empty)
    finally:
        await core_db.engine.dispose()


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed the demo company.")
    parser.add_argument("--if-empty", action="store_true", help="skip when any tenant exists")
    args = parser.parse_args()
    seeded = asyncio.run(_main(if_empty=args.if_empty))
    print("Demo data seeded." if seeded else "Tenants exist; demo seed skipped.")


if __name__ == "__main__":
    main()
