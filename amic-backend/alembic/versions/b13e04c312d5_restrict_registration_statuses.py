"""restrict registration statuses

Revision ID: b13e04c312d5
Revises: c2d734d09b8b
Create Date: 2026-09-10

"""

from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = "b13e04c312d5"
down_revision: Union[str, Sequence[str], None] = "c2d734d09b8b"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Statuts d'inscription autorisés :
    # pending = En attente
    # confirmed = Confirmé
    op.create_check_constraint(
        "ck_registrations_status",
        "registrations",
        "status IN ('pending', 'confirmed')",
    )

    # Statuts de paiement autorisés :
    # pending = En attente
    # paid = Payé
    op.create_check_constraint(
        "ck_registrations_payment_status",
        "registrations",
        "payment_status IN ('pending', 'paid')",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_registrations_payment_status",
        "registrations",
        type_="check",
    )

    op.drop_constraint(
        "ck_registrations_status",
        "registrations",
        type_="check",
    )
