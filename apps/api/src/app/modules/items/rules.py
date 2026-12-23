"""Item logic without I/O, unit-tested in tests/test_items.py."""

from collections import Counter
from collections.abc import Iterable

from app.core.identity import UserRole
from app.modules.items.models import ItemStatus
from app.modules.items.schemas import ItemCountsOut


def count_by_status(statuses: Iterable[ItemStatus]) -> ItemCountsOut:
    counts = Counter(statuses)
    return ItemCountsOut(todo=counts["todo"], doing=counts["doing"], done=counts["done"])


def can_delete(*, role: UserRole, is_creator: bool) -> bool:
    """Anyone edits any item; only its creator or an admin deletes it."""
    return is_creator or role in ("owner", "admin")
