"""add webinar content fields

Revision ID: 37344db8aaa3
Revises: 9c7ad3d5714b
Create Date: 2026-09-13 23:00:37.481748

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '37344db8aaa3'
down_revision: Union[str, Sequence[str], None] = '9c7ad3d5714b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade():
    op.add_column(
        "webinars",
        sa.Column("agenda", sa.JSON(), nullable=True),
    )

    op.add_column(
        "webinars",
        sa.Column("key_topics", sa.JSON(), nullable=True),
    )

    op.add_column(
        "webinars",
        sa.Column("objectives", sa.JSON(), nullable=True),
    )

    op.add_column(
        "webinars",
        sa.Column("access_instructions", sa.Text(), nullable=True),
    )

    op.alter_column(
        "webinars",
        "meeting_url",
        existing_type=sa.VARCHAR(length=255),
        type_=sa.VARCHAR(length=500),
        existing_nullable=True,
    )


def downgrade():
    op.alter_column(
        "webinars",
        "meeting_url",
        existing_type=sa.VARCHAR(length=500),
        type_=sa.VARCHAR(length=255),
        existing_nullable=True,
    )

    op.drop_column("webinars", "access_instructions")
    op.drop_column("webinars", "objectives")
    op.drop_column("webinars", "key_topics")
    op.drop_column("webinars", "agenda")
