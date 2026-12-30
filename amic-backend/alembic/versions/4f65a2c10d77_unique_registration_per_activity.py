"""Prevent duplicate registration of a participant to an activity."""

from typing import Sequence, Union

from alembic import op


revision: str = "4f65a2c10d77"
down_revision: Union[str, Sequence[str], None] = "aa56a28b4adf"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_unique_constraint(
        "uq_registrations_participant_activity",
        "registrations",
        ["participant_id", "activity_id"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "uq_registrations_participant_activity",
        "registrations",
        type_="unique",
    )
