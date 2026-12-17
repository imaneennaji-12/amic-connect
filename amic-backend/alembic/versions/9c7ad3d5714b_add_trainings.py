"""add trainings

Revision ID: 9c7ad3d5714b
Revises: b13e04c312d5
Create Date: 2026-09-12 16:39:47.805533

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '9c7ad3d5714b'
down_revision: Union[str, Sequence[str], None] = 'b13e04c312d5'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "trainings",
        sa.Column("program_description", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("trainings", "program_description")

