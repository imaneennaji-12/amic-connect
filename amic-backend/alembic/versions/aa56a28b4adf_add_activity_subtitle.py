"""add activity subtitle

Revision ID: aa56a28b4adf
Revises: 37344db8aaa3
Create Date: 2026-09-13 23:20:52.129128

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "aa56a28b4adf"
down_revision: Union[str, Sequence[str], None] = "37344db8aaa3"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "activities",
        sa.Column("subtitle", sa.String(length=500), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("activities", "subtitle")
