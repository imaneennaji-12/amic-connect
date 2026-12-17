"""add payment status to registrations

Revision ID: c2d734d09b8b
Revises: 74cb51b6b46f
Create Date: 2026-09-10 15:36:10.651622

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "c2d734d09b8b"
down_revision: Union[str, Sequence[str], None] = "74cb51b6b46f"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "registrations",
        sa.Column(
            "payment_status",
            sa.String(length=20),
            nullable=False,
            server_default="pending",
        ),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column(
        "registrations",
        "payment_status",
    )
