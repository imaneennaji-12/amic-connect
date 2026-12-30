import os
from datetime import datetime

os.environ.setdefault("SECRET_KEY", "test-only-secret-key-not-for-production")
os.environ.setdefault("DATABASE_URL", "sqlite://")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.database import Base, get_db
from app.main import app
from app.models import Administrator, Event, Training, Webinar
from app.models.activity import ActivityStatus


@pytest.fixture
def client_and_db():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as client:
        db = TestingSessionLocal()
        try:
            admin = Administrator(
                first_name="Admin",
                last_name="Test",
                email="admin-test@example.org",
                password_hash="not-used-by-these-tests",
            )
            db.add(admin)
            db.flush()

            event = Event(
                title="Événement test",
                start_datetime=datetime(2030, 1, 1, 10, 0),
                status=ActivityStatus.PUBLISHED,
                is_paid=True,
                price=100,
                payment_method="bank_transfer",
                payment_beneficiary="Bénéficiaire test",
                payment_bank="Banque test",
                payment_rib="RIB-SECRET-TEST",
                payment_swift="SWIFT-SECRET-TEST",
                administrator_id=admin.id,
            )
            training = Training(
                title="Formation test",
                start_datetime=datetime(2030, 1, 2, 10, 0),
                status=ActivityStatus.PUBLISHED,
                is_paid=True,
                price=200,
                payment_method="bank_transfer",
                payment_beneficiary="Bénéficiaire test",
                payment_bank="Banque test",
                payment_rib="RIB-SECRET-TEST",
                administrator_id=admin.id,
            )
            webinar = Webinar(
                title="Webinaire test",
                start_datetime=datetime(2030, 1, 3, 10, 0),
                status=ActivityStatus.PUBLISHED,
                platform="Test platform",
                meeting_url="https://meet.example.org/secret-room",
                meeting_password="WEBINAR-SECRET-TEST",
                administrator_id=admin.id,
            )
            db.add_all([event, training, webinar])
            db.commit()
            db.refresh(event)
            db.refresh(training)
            db.refresh(webinar)
            yield client, event, training, webinar
        finally:
            db.close()
            app.dependency_overrides.clear()
            Base.metadata.drop_all(bind=engine)
            engine.dispose()


@pytest.fixture
def client(client_and_db):
    return client_and_db[0]
