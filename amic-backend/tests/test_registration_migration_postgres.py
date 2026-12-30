import importlib.util
import os
import uuid
from pathlib import Path

import pytest
from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import create_engine, text
from sqlalchemy.exc import IntegrityError


def test_registration_unique_constraint_migration_on_isolated_e2e_database():
    database_url = os.environ.get("DATABASE_URL")
    if not database_url or not database_url.startswith("postgresql"):
        pytest.fail("Ce test exige DATABASE_URL PostgreSQL vers amic_e2e ou amic_test; aucun fallback SQLite.")

    engine = create_engine(database_url)
    connection = engine.connect()
    transaction = connection.begin()
    schema = f"phase2_migration_test_{uuid.uuid4().hex}"
    try:
        database = connection.execute(text("SELECT current_database()")).scalar_one()
        assert database in {"amic_e2e", "amic_test"}, (
            "Arrêt de sécurité: seules les bases amic_e2e et amic_test sont autorisées."
        )

        connection.execute(text(f'CREATE SCHEMA "{schema}"'))
        connection.execute(text(f'SET LOCAL search_path TO "{schema}"'))
        connection.execute(
            text(
                "CREATE TABLE registrations "
                "(participant_id INTEGER NOT NULL, activity_id INTEGER NOT NULL)"
            )
        )

        migration_path = (
            Path(__file__).parents[1]
            / "alembic"
            / "versions"
            / "4f65a2c10d77_unique_registration_per_activity.py"
        )
        spec = importlib.util.spec_from_file_location("unique_registration_migration", migration_path)
        migration = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(migration)

        with Operations.context(MigrationContext.configure(connection)):
            migration.upgrade()

        constraint_count = connection.execute(
            text(
                "SELECT COUNT(*) FROM pg_constraint c "
                "JOIN pg_namespace n ON n.oid = c.connamespace "
                "WHERE n.nspname = :schema AND c.conname = :constraint_name"
            ),
            {
                "schema": schema,
                "constraint_name": "uq_registrations_participant_activity",
            },
        ).scalar_one()
        assert constraint_count == 1

        connection.execute(
            text("INSERT INTO registrations (participant_id, activity_id) VALUES (1, 10)")
        )
        with pytest.raises(IntegrityError):
            with connection.begin_nested():
                connection.execute(
                    text("INSERT INTO registrations (participant_id, activity_id) VALUES (1, 10)")
                )

        with Operations.context(MigrationContext.configure(connection)):
            migration.downgrade()

        connection.execute(
            text("INSERT INTO registrations (participant_id, activity_id) VALUES (1, 10)")
        )
        assert connection.execute(text("SELECT COUNT(*) FROM registrations")).scalar_one() == 2
    finally:
        transaction.rollback()
        connection.close()
        engine.dispose()
