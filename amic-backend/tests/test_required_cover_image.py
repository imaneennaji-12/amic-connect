import json
from io import BytesIO
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.api import events, trainings, webinars
from app.api.deps import get_current_admin
from app.database.database import get_db
from app.main import app
from app.models.activity import Activity


def _png() -> bytes:
    stream = BytesIO()
    Image.new("RGB", (2, 2), color="blue").save(stream, format="PNG")
    return stream.getvalue()


def _payload(kind: str) -> dict:
    common = {
        "title": f"Synthetic {kind}",
        "start_datetime": "2030-01-01T10:00:00",
        "status": "draft",
    }
    if kind == "event":
        return {**common, "location": "Synthetic location", "is_paid": False}
    if kind == "training":
        return {
            **common,
            "price": 100,
            "payment_method": "bank_transfer",
            "payment_beneficiary": "Synthetic beneficiary",
            "payment_bank": "Synthetic bank",
            "payment_rib": "TEST-RIB-123456",
        }
    return {
        **common,
        "platform": "Synthetic platform",
        "meeting_url": "https://example.org/meeting",
    }


def _endpoint(kind: str) -> str:
    return {"event": "/api/events/", "training": "/api/trainings/", "webinar": "/api/webinars/"}[kind]


def _image_folder(kind: str) -> str:
    return {"event": "events", "training": "trainings", "webinar": "webinars"}[kind]


def _activity_count() -> int:
    db_generator = app.dependency_overrides[get_db]()
    db = next(db_generator)
    try:
        return db.query(Activity).count()
    finally:
        db_generator.close()


@pytest.mark.parametrize("kind", ["event", "training", "webinar"])
@pytest.mark.parametrize("upload", ["missing", "spoofed", "oversized"])
def test_failed_cover_upload_does_not_create_activity(client_and_db, monkeypatch, tmp_path, kind, upload):
    client, *_ = client_and_db
    app.dependency_overrides[get_current_admin] = lambda: SimpleNamespace(id=1)
    upload_dirs = {
        "event": (events, "UPLOAD_DIR"),
        "training": (trainings, "UPLOAD_DIR"),
        "webinar": (webinars, "UPLOAD_DIR"),
    }
    module, attribute = upload_dirs[kind]
    monkeypatch.setattr(module, attribute, str(tmp_path / kind))
    before = _activity_count()
    form_data = {"payload": json.dumps(_payload(kind))}
    files = None
    if upload == "spoofed":
        files = {"file": ("not-really.png", b"not an image", "image/png")}
    elif upload == "oversized":
        files = {"file": ("too-large.png", b"x" * (5 * 1024 * 1024 + 1), "image/png")}

    response = client.post(_endpoint(kind), data=form_data, files=files)

    assert response.status_code == 400
    assert "image" in response.json()["detail"].lower()
    assert _activity_count() == before
    assert not list((tmp_path / kind).glob("*")) if (tmp_path / kind).exists() else True


@pytest.mark.parametrize("kind", ["event", "training", "webinar"])
def test_valid_cover_is_saved_with_activity(client_and_db, monkeypatch, tmp_path, kind):
    client, *_ = client_and_db
    app.dependency_overrides[get_current_admin] = lambda: SimpleNamespace(id=1)
    upload_dirs = {
        "event": (events, "UPLOAD_DIR"),
        "training": (trainings, "UPLOAD_DIR"),
        "webinar": (webinars, "UPLOAD_DIR"),
    }
    module, attribute = upload_dirs[kind]
    upload_dir = tmp_path / "uploads" / _image_folder(kind)
    monkeypatch.setattr(module, attribute, str(upload_dir))

    response = client.post(
        _endpoint(kind),
        data={"payload": json.dumps(_payload(kind))},
        files={"file": ("cover.png", _png(), "image/png")},
    )

    assert response.status_code == 201, response.text
    assert response.json()["image"].startswith(f"/uploads/{_image_folder(kind)}/")
    assert len(list(upload_dir.iterdir())) == 1
