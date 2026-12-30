import pytest

from app.api.deps import get_current_admin
from app.core.config import settings
from app.core.limiter import limiter
from app.core.security import create_access_token, hash_password
from app.database.database import get_db
from app.main import app
from app.models import Administrator
from starlette.websockets import WebSocketDisconnect


def _route(path: str, method: str = "GET"):
    for route in app.routes:
        if getattr(route, "path", None) == path and method in getattr(route, "methods", set()):
            return route
    raise AssertionError(f"Route {method} {path} introuvable")


def _dependency_callables(route):
    result = []
    pending = list(route.dependant.dependencies)
    while pending:
        dependency = pending.pop()
        result.append(dependency.call)
        pending.extend(dependency.dependencies)
    return result


def test_dashboard_requires_admin_authentication(client):
    response = client.get("/api/dashboard")

    assert response.status_code == 401


def test_email_test_endpoint_requires_admin_authentication():
    # Contrat vérifié sans appeler l'endpoint, qui pourrait envoyer un vrai email.
    route = _route("/api/test-brevo", "POST")

    assert get_current_admin in _dependency_callables(route)


def test_public_event_does_not_expose_bank_details(client_and_db):
    client, event, _, _ = client_and_db

    response = client.get(f"/api/events/public/token/{event.public_token}")

    assert response.status_code == 200
    body = response.json()
    for secret_field in (
        "payment_beneficiary",
        "payment_bank",
        "payment_rib",
        "payment_swift",
    ):
        assert secret_field not in body


def test_public_training_does_not_expose_bank_details(client_and_db):
    client, _, training, _ = client_and_db

    response = client.get(f"/api/trainings/public/{training.public_token}")

    assert response.status_code == 200
    body = response.json()
    for secret_field in (
        "payment_beneficiary",
        "payment_bank",
        "payment_rib",
        "payment_swift",
    ):
        assert secret_field not in body


def test_public_webinar_does_not_expose_meeting_credentials(client_and_db):
    client, _, _, webinar = client_and_db

    response = client.get(f"/api/webinars/public/{webinar.public_token}")

    assert response.status_code == 200
    body = response.json()
    assert "meeting_url" not in body
    assert "meeting_password" not in body


@pytest.mark.parametrize("activity_type", ["event", "training", "webinar"])
def test_public_registration_is_rate_limited(client_and_db, activity_type):
    client, event, training, webinar = client_and_db
    limiter._storage.reset()
    activity = {"event": event, "training": training, "webinar": webinar}[activity_type]
    path = {
        "event": f"/api/public/events/token/{activity.public_token}/register",
        "training": f"/api/public/trainings/token/{activity.public_token}/register",
        "webinar": f"/api/public/webinars/token/{activity.public_token}/register",
    }[activity_type]

    responses = [
        client.post(
            path,
            json={
                "first_name": "Synthetic",
                "last_name": "Test",
                "email": f"rate-{activity_type}-{index}@example.org",
            },
        )
        for index in range(11)
    ]

    assert all(response.status_code == 201 for response in responses[:10])
    assert responses[10].status_code == 429


@pytest.mark.parametrize("secure", [False, True])
def test_auth_cookie_secure_attribute_is_configurable(client_and_db, monkeypatch, secure):
    client, *_ = client_and_db
    monkeypatch.setattr(settings, "COOKIE_SECURE", secure)

    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)
    try:
        admin = db.query(Administrator).first()
        admin.password_hash = hash_password("synthetic-test-password")
        email = admin.email
        db.commit()
    finally:
        db_generator.close()

    response = client.post(
        "/api/auth/login",
        json={"email": email, "password": "synthetic-test-password"},
    )

    assert response.status_code == 200
    set_cookie = response.headers["set-cookie"].lower()
    assert ("; secure" in set_cookie) is secure


@pytest.mark.parametrize(
    ("origin", "should_connect"),
    [
        ("http://localhost:5173", True),
        ("https://untrusted.example", False),
        (None, False),
    ],
)
def test_websocket_requires_an_allowed_origin(client_and_db, origin, should_connect):
    client, *_ = client_and_db
    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)
    try:
        admin = db.query(Administrator).first()
        token = create_access_token({"sub": str(admin.id), "role": admin.role})
    finally:
        db_generator.close()

    headers = {"Cookie": f"amic_token={token}"}
    if origin is not None:
        headers["Origin"] = origin

    if should_connect:
        with client.websocket_connect("/ws/notifications", headers=headers) as websocket:
            websocket.close()
    else:
        with pytest.raises(WebSocketDisconnect) as error:
            with client.websocket_connect("/ws/notifications", headers=headers):
                pass
        assert error.value.code == 1008
