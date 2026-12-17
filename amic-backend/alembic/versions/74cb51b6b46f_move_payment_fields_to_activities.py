"""move payment fields to activities

Revision ID: 74cb51b6b46f
Revises: 0841201e4ce8
Create Date: 2026-09-10
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "74cb51b6b46f"
down_revision: Union[str, Sequence[str], None] = "0841201e4ce8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # ---------------------------------------------------------
    # 1. Ajouter les informations de paiement dans activities
    # ---------------------------------------------------------

    op.add_column(
        "activities",
        sa.Column(
            "is_paid",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
    )

    op.add_column(
        "activities",
        sa.Column("price", sa.Numeric(10, 2), nullable=True),
    )

    op.add_column(
        "activities",
        sa.Column("payment_method", sa.String(50), nullable=True),
    )

    op.add_column(
        "activities",
        sa.Column("payment_beneficiary", sa.String(255), nullable=True),
    )

    op.add_column(
        "activities",
        sa.Column("payment_bank", sa.String(255), nullable=True),
    )

    op.add_column(
        "activities",
        sa.Column("payment_rib", sa.String(100), nullable=True),
    )

    op.add_column(
        "activities",
        sa.Column("payment_swift", sa.String(50), nullable=True),
    )

    op.add_column(
        "activities",
        sa.Column("payment_due_date", sa.Date(), nullable=True),
    )

    op.add_column(
        "activities",
        sa.Column("payment_instructions", sa.Text(), nullable=True),
    )

    # ---------------------------------------------------------
    # 2. Copier les anciennes données des événements
    # ---------------------------------------------------------

    op.execute(
        """
        UPDATE activities a
        SET
            is_paid = COALESCE(e.is_paid, FALSE),
            price = e.price
        FROM events e
        WHERE a.id = e.id
        """
    )

    # ---------------------------------------------------------
    # 3. Copier les anciens prix des formations
    # ---------------------------------------------------------
    #
    # Les formations sont considérées comme payantes.
    # Le prix existant est conservé.
    #

    op.execute(
        """
        UPDATE activities a
        SET
            is_paid = TRUE,
            price = t.price
        FROM trainings t
        WHERE a.id = t.id
        """
    )

    # ---------------------------------------------------------
    # 4. Les webinaires restent gratuits
    # ---------------------------------------------------------

    op.execute(
        """
        UPDATE activities a
        SET
            is_paid = FALSE,
            price = NULL
        FROM webinars w
        WHERE a.id = w.id
        """
    )

    # ---------------------------------------------------------
    # 5. Supprimer les anciennes colonnes
    # ---------------------------------------------------------

    op.drop_column("events", "is_paid")
    op.drop_column("events", "price")

    op.drop_column("trainings", "price")

    # Le modèle SQLAlchemy possède déjà un default Python.
    # On retire uniquement le server_default utilisé
    # temporairement pendant la migration.
    op.alter_column(
        "activities",
        "is_paid",
        server_default=None,
    )


def downgrade() -> None:
    # ---------------------------------------------------------
    # 1. Recréer les anciennes colonnes
    # ---------------------------------------------------------

    op.add_column(
        "events",
        sa.Column(
            "is_paid",
            sa.Boolean(),
            nullable=True,
        ),
    )

    op.add_column(
        "events",
        sa.Column(
            "price",
            sa.Numeric(10, 2),
            nullable=True,
        ),
    )

    op.add_column(
        "trainings",
        sa.Column(
            "price",
            sa.Numeric(10, 2),
            nullable=True,
        ),
    )

    # ---------------------------------------------------------
    # 2. Restaurer les données des événements
    # ---------------------------------------------------------

    op.execute(
        """
        UPDATE events e
        SET
            is_paid = a.is_paid,
            price = a.price
        FROM activities a
        WHERE e.id = a.id
        """
    )

    # ---------------------------------------------------------
    # 3. Restaurer les prix des formations
    # ---------------------------------------------------------

    op.execute(
        """
        UPDATE trainings t
        SET price = a.price
        FROM activities a
        WHERE t.id = a.id
        """
    )

    # ---------------------------------------------------------
    # 4. Supprimer les colonnes de paiement de activities
    # ---------------------------------------------------------

    op.drop_column("activities", "payment_instructions")
    op.drop_column("activities", "payment_due_date")
    op.drop_column("activities", "payment_swift")
    op.drop_column("activities", "payment_rib")
    op.drop_column("activities", "payment_bank")
    op.drop_column("activities", "payment_beneficiary")
    op.drop_column("activities", "payment_method")
    op.drop_column("activities", "price")
    op.drop_column("activities", "is_paid")