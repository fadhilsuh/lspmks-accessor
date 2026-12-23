"""add assessor_created activity action

Revision ID: b7c4e91a2d08
Revises: 1dc3d8342255
Create Date: 2026-12-23 02:45:00.000000
"""

from collections.abc import Sequence

from alembic import op

revision: str = "b7c4e91a2d08"
down_revision: str | Sequence[str] | None = "1dc3d8342255"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

OLD_ACTIONS = (
    "cv_screened",
    "eligible",
    "not_eligible",
    "assessor_matched",
    "no_assessor_capacity",
    "assessor_assigned",
    "assessor_updated",
    "assessors_imported",
    "cv_uploaded",
    "cv_deleted",
    "cv_compared",
    "lead_generated",
    "lead_updated",
    "sent_to_marketing",
    "message_proposed",
    "message_approved",
    "message_failed",
    "whatsapp_sent",
    "email_sent",
    "campaign_proposed",
    "reply_received",
)
NEW_ACTIONS = (
    *OLD_ACTIONS[:6],
    "assessor_created",
    *OLD_ACTIONS[6:],
)


def _set_actions(actions: tuple[str, ...]) -> None:
    allowed = ", ".join(f"'{action}'" for action in actions)
    op.drop_constraint(op.f("activity_logs_action_check"), "activity_logs", type_="check")
    op.create_check_constraint(
        op.f("activity_logs_action_check"), "activity_logs", f"action IN ({allowed})"
    )


def upgrade() -> None:
    # Autogenerate does not see CHECK changes on existing tables.
    _set_actions(NEW_ACTIONS)


def downgrade() -> None:
    _set_actions(OLD_ACTIONS)
