import os
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func
from sqlalchemy.orm import sessionmaker

from app.database.database import Base, get_db
from app.main import app
from app.models import Administrator, Event
from app.models.activity import ActivityStatus
from app.models.registration import Registration


@pytest.fixture
def postgres_registration_client():
    database_url = os.environ.get("DATABASE_URL")
    if not database_url or not database_url.startswith("postgresql"):
        pytest.fail("Ce test exige DATABASE_URL PostgreSQL vers amic_e2e ou amic_test; aucun fallback SQLite.")

    engine = create_engine(database_url, pool_size=8, max_overflow=0)
    with engine.connect() as connection:
        actual_database = connection.exec_driver_sql("SELECT current_database()").scalar_one()
    if actual_database not in {"amic_e2e", "amic_test"}:
        engine.dispose()
        pytest.fail(
            "Arrêt de sécurité: base connectée inattendue "
            f"({actual_database}); seules amic_e2e et amic_test sont autorisées."
        )

    schema = f"phase2_registration_test_{uuid.uuid4().hex}"
    with engine.begin() as connection:
        connection.exec_driver_sql(f'CREATE SCHEMA "{schema}"')

    test_engine = engine.execution_options(schema_translate_map={None: schema})
    Base.metadata.create_all(test_engine)
    TestSession = sessionmaker(bind=test_engine, autoflush=False, autocommit=False)

    def override_get_db():
        session = TestSession()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    session = TestSession()
    try:
        admin = Administrator(
            first_name="Synthetic",
            last_name="Test",
            email=f"admin-{uuid.uuid4().hex}@example.org",
            password_hash="unused-test-hash",
        )
        session.add(admin)
        session.flush()

        capped_event = Event(
            title="Synthetic capacity test",
            start_datetime=datetime(2030, 1, 1, 10, 0),
            status=ActivityStatus.PUBLISHED,
            capacity_max=1,
            administrator_id=admin.id,
        )
        duplicate_event = Event(
            title="Synthetic duplicate test",
            start_datetime=datetime(2030, 1, 2, 10, 0),
            status=ActivityStatus.PUBLISHED,
            administrator_id=admin.id,
        )
        session.add_all([capped_event, duplicate_event])
        session.commit()
        capped_token, duplicate_token = capped_event.public_token, duplicate_event.public_token
    finally:
        session.close()

    try:
        yield capped_token, duplicate_token, TestSession
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(test_engine)
        with engine.begin() as connection:
            connection.exec_driver_sql(f'DROP SCHEMA "{schema}"')
        engine.dispose()


def _concurrent_registration(token, emails):
    start = threading.Barrier(len(emails))

    def register(email):
        start.wait(timeout=10)
        with TestClient(app, raise_server_exceptions=False) as client:
            return client.post(
                f"/api/public/events/token/{token}/register",
                json={"first_name": "Synthetic", "last_name": "Test", "email": email},
            ).status_code

    with ThreadPoolExecutor(max_workers=len(emails)) as executor:
        return sorted(executor.map(register, emails))


def test_concurrent_registrations_do_not_exceed_capacity(postgres_registration_client):
    capped_token, _, _ = postgres_registration_client
    emails = [f"capacity-{uuid.uuid4().hex}@example.org" for _ in range(2)]

    assert _concurrent_registration(capped_token, emails) == [201, 400]


def test_concurrent_duplicate_registration_is_rejected(postgres_registration_client):
    _, duplicate_token, session_factory = postgres_registration_client
    email = f"duplicate-{uuid.uuid4().hex}@example.org"

    assert _concurrent_registration(duplicate_token, [email, email]) == [201, 400]

    session = session_factory()
    try:
        assert session.query(func.count(Registration.id)).scalar() == 1
    finally:
        session.close()
