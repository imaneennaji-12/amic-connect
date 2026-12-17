from app.database.database import SessionLocal
from app.models.event import Event
from app.models.registration import Registration
from app.services.payment_notice_pdf import build_payment_notice_pdf


db = SessionLocal()

try:
    event = (
        db.query(Event)
        .filter(Event.id == 20)
        .first()
    )

    registration = (
        db.query(Registration)
        .filter(Registration.id == 6)
        .first()
    )

    if not event:
        raise Exception("Événement 20 introuvable")

    if not registration:
        raise Exception("Inscription 6 introuvable")

    pdf_buffer, filename = build_payment_notice_pdf(
        event,
        registration,
    )

    output_path = f"/tmp/{filename}"

    with open(output_path, "wb") as file:
        file.write(pdf_buffer.getvalue())

    print(f"PDF généré : {output_path}")

finally:
    db.close()
