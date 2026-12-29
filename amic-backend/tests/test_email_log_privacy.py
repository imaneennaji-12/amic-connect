import logging

import pytest

from app.services import brevo_service


@pytest.mark.parametrize("email_kind", ["registration", "payment", "webinar"])
@pytest.mark.parametrize("fails", [False, True])
def test_email_delivery_logs_mask_recipient(monkeypatch, caplog, email_kind, fails):
    address = "private.participant@example.org"

    def fake_send_email(**kwargs):
        if fails:
            raise RuntimeError("synthetic provider failure")
        return {"messageId": "synthetic-id"}

    monkeypatch.setattr(brevo_service, "send_email", fake_send_email)
    caplog.set_level(logging.INFO, logger="app.services.brevo_service")

    if email_kind == "registration":
        brevo_service.send_registration_confirmation_email(
            address,
            "Synthetic test",
            "Test activity",
            "01/01/2030",
        )
    elif email_kind == "payment":
        brevo_service.send_payment_notice_email(
            address,
            "Synthetic test",
            "Test activity",
            "100",
            b"synthetic attachment",
            "test.pdf",
        )
    else:
        brevo_service.send_webinar_confirmation_email(
            address,
            "Synthetic test",
            "Test webinar",
            "01/01/2030",
            "Test platform",
            None,
        )

    assert address not in caplog.text
    assert "***@***" in caplog.text


def test_provider_error_message_has_emails_redacted():
    assert brevo_service._mask_emails("invalid recipient private@example.org") == (
        "invalid recipient ***@***"
    )
