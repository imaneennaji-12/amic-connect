from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks, Request
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Literal
from datetime import datetime, timezone

import io
import re

from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter

from app.database.database import get_db
from app.models.event import Event
from app.models.training import Training
from app.models.webinar import Webinar
from app.models.participant import Participant
from app.models.registration import Registration
from app.models.activity import ActivityStatus
from app.models.administrator import Administrator
from app.api.deps import get_current_admin
from app.core.limiter import limiter
from app.services.notification_service import notification_manager
from app.api.event_sheet import build_event_sheet_pdf
from app.api.training_sheet import build_training_sheet_pdf
from app.api.webinar_sheet import build_webinar_sheet_pdf
from app.services.payment_notice_pdf import build_payment_notice_pdf
from app.services.brevo_service import (
    send_registration_confirmation_email,
    send_payment_notice_email,
    send_webinar_confirmation_email,
)
from app.services.registration_lock import lock_activity_for_registration


router = APIRouter(tags=["registrations"])


# ============================================================
# Schémas
# ============================================================

class RegistrationOut(BaseModel):
    id: int
    status: str
    payment_status: str
    presence: Optional[bool]
    registered_at: str

    participant_first_name: str
    participant_last_name: str
    participant_email: str

    participant_phone: Optional[str] = None
    participant_organization: Optional[str] = None

    class Config:
        from_attributes = True


class RegistrationUpdate(BaseModel):
    status: Optional[Literal["pending", "confirmed"]] = None
    payment_status: Optional[Literal["pending", "paid"]] = None
    presence: Optional[bool] = None


class PublicRegistrationCreate(BaseModel):
    first_name: str
    last_name: str
    email: EmailStr
    phone: Optional[str] = None
    organization: Optional[str] = None
    role: Optional[str] = None
    custom_answers: dict = Field(default_factory=dict)


# ============================================================
# ÉVÉNEMENTS — inscriptions
# ============================================================

@router.get(
    "/api/events/{event_id}/registrations",
    response_model=List[RegistrationOut],
)
def list_event_registrations(
    event_id: int,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Événement introuvable")

    return [
        RegistrationOut(
            id=reg.id,
            status=reg.status,
            payment_status=reg.payment_status,
            presence=reg.presence,
            registered_at=reg.registered_at.isoformat(),
            participant_first_name=reg.participant.first_name,
            participant_last_name=reg.participant.last_name,
            participant_email=reg.participant.email,
            participant_phone=reg.participant.phone,
            participant_organization=reg.participant.organization,
        )
        for reg in event.registrations
    ]


@router.patch(
    "/api/events/{event_id}/registrations/{registration_id}",
    response_model=RegistrationOut,
)
def update_registration(
    event_id: int,
    registration_id: int,
    payload: RegistrationUpdate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    reg = (
        db.query(Registration)
        .filter(
            Registration.id == registration_id,
            Registration.activity_id == event_id,
        )
        .first()
    )
    if not reg:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Inscription introuvable")

    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Événement introuvable")

    send_confirmation_email = False

    if payload.status is not None:
        old_status = reg.status
        new_status = payload.status
        reg.status = new_status

        if new_status == "confirmed" and old_status != "confirmed":
            reg.confirmed_at = datetime.now(timezone.utc)
            send_confirmation_email = True
        elif new_status != "confirmed":
            reg.confirmed_at = None

    if payload.payment_status is not None:
        if not event.is_paid:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Le suivi du paiement n'est pas disponible pour un événement gratuit.",
            )
        reg.payment_status = payload.payment_status

    if payload.presence is not None:
        reg.presence = payload.presence

    db.commit()
    db.refresh(reg)

    if send_confirmation_email:
        recipient_name = f"{reg.participant.first_name} {reg.participant.last_name}".strip()
        activity_date = event.start_datetime.strftime("%d/%m/%Y à %H:%M")

        pdf_buffer, pdf_filename = build_event_sheet_pdf(event)
        pdf_content = pdf_buffer.getvalue()

        background_tasks.add_task(
            send_registration_confirmation_email,
            reg.participant.email,
            recipient_name,
            event.title,
            activity_date,
            event.location,
            pdf_content,
            pdf_filename,
        )

        if event.is_paid and reg.payment_status != "paid":
            payment_pdf_buffer, payment_pdf_filename = build_payment_notice_pdf(event, reg)
            payment_pdf_content = payment_pdf_buffer.getvalue()
            amount = f"{event.price:.2f}"

            background_tasks.add_task(
                send_payment_notice_email,
                reg.participant.email,
                recipient_name,
                event.title,
                amount,
                payment_pdf_content,
                payment_pdf_filename,
            )

    return RegistrationOut(
        id=reg.id,
        status=reg.status,
        payment_status=reg.payment_status,
        presence=reg.presence,
        registered_at=reg.registered_at.isoformat(),
        participant_first_name=reg.participant.first_name,
        participant_last_name=reg.participant.last_name,
        participant_email=reg.participant.email,
        participant_phone=reg.participant.phone,
        participant_organization=reg.participant.organization,
    )


@router.post("/api/public/events/token/{token}/register", status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
async def public_register(
    request: Request,
    token: str,
    payload: PublicRegistrationCreate,
    db: Session = Depends(get_db),
):
    event = (
        db.query(Event)
        .filter(Event.public_token == token, Event.status == ActivityStatus.PUBLISHED)
        .first()
    )
    if not event:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Événement introuvable ou non publié")

    lock_activity_for_registration(db, event.id)
    if event.capacity_max and len(event.registrations) >= event.capacity_max:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Capacité maximale atteinte pour cet événement.")

    participant = (
        db.query(Participant).filter(Participant.email == payload.email.lower()).first()
    )

    if not participant:
        participant = Participant(
            first_name=payload.first_name,
            last_name=payload.last_name,
            email=payload.email.lower(),
            phone=payload.phone,
            organization=payload.organization,
            role=payload.role,
        )
        db.add(participant)
        db.flush()

    already_registered = (
        db.query(Registration)
        .filter(
            Registration.participant_id == participant.id,
            Registration.activity_id == event.id,
        )
        .first()
    )
    if already_registered:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Vous êtes déjà inscrit à cet événement.")

    registration = Registration(
        participant_id=participant.id,
        activity_id=event.id,
        status="pending",
        payment_status="pending",
        custom_answers=payload.custom_answers or None,
    )
    participant_id = participant.id
    db.add(registration)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if db.query(Registration).filter(
            Registration.participant_id == participant_id,
            Registration.activity_id == event.id,
        ).first():
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "Vous êtes déjà inscrit à cet événement.",
            ) from exc
        raise
    db.refresh(registration)

# Envoyer une notification aux administrateurs connectés

    await notification_manager.broadcast({
        "type": "new_registration",
        "title": "Nouvelle inscription",
        "message": (
            f"{payload.first_name} {payload.last_name} "
            f"s'est inscrit(e) à l'événement : {event.title}"
        ),
        "activity_type": "event",
        "activity_id": event.id,
        "registration_id": registration.id,
    })

    return {
        "message": "Inscription enregistrée avec succès.",
        "payment_required": bool(event.is_paid),
        "payment_status": registration.payment_status if event.is_paid else None,
    }


@router.get("/api/registrations/event/{event_id}/export.xlsx")
def export_event_participants_excel(
    event_id: int,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Événement introuvable")

    registrations = (
        db.query(Registration)
        .join(Participant)
        .filter(Registration.activity_id == event_id)
        .order_by(Registration.registered_at.asc())
        .all()
    )

    workbook = Workbook()
    worksheet = workbook.active
    worksheet.title = "Participants"

    headers = [
        "Nom", "Prénom", "Email", "Téléphone", "Organisation",
        "Fonction", "Statut", "Présence", "Date d'inscription", "Paiement",
    ]

    status_labels = {"pending": "En attente", "confirmed": "Confirmé"}
    payment_status_labels = {"pending": "En attente", "paid": "Payé"}

    custom_fields = []
    for field in (event.registration_fields or []):
        key = field.get("key")
        label = field.get("label") or key
        if key:
            custom_fields.append({"key": key, "label": label})

    headers.extend(field["label"] for field in custom_fields)

    for column_index, header in enumerate(headers, start=1):
        cell = worksheet.cell(row=1, column=column_index, value=header)
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill(fill_type="solid", fgColor="DD001F")
        cell.alignment = Alignment(horizontal="center", vertical="center")

    worksheet.freeze_panes = "A2"

    for row_index, registration in enumerate(registrations, start=2):
        participant = registration.participant
        presence_value = ""
        if registration.presence is True:
            presence_value = "Présent"
        elif registration.presence is False:
            presence_value = "Absent"

        registered_at = registration.registered_at
        if registered_at:
            registered_at = registered_at.strftime("%d/%m/%Y %H:%M")

        row = [
            participant.last_name or "",
            participant.first_name or "",
            participant.email or "",
            participant.phone or "",
            participant.organization or "",
            participant.role or "",
            status_labels.get(registration.status, registration.status or ""),
            presence_value,
            registered_at or "",
            payment_status_labels.get(registration.payment_status, registration.payment_status or ""),
        ]

        custom_answers = registration.custom_answers or {}
        for field in custom_fields:
            value = custom_answers.get(field["key"], "")
            if value is None:
                value = ""
            if isinstance(value, (list, dict)):
                value = str(value)
            row.append(value)

        for column_index, value in enumerate(row, start=1):
            cell = worksheet.cell(row=row_index, column=column_index, value=value)
            cell.alignment = Alignment(vertical="center")

    for column_cells in worksheet.columns:
        max_length = 0
        column_letter = get_column_letter(column_cells[0].column)
        for cell in column_cells:
            value = str(cell.value) if cell.value is not None else ""
            max_length = max(max_length, len(value))
        worksheet.column_dimensions[column_letter].width = min(max(max_length + 2, 12), 40)

    worksheet.row_dimensions[1].height = 25

    output = io.BytesIO()
    workbook.save(output)
    output.seek(0)

    safe_title = re.sub(r"[^\w\s-]", "", event.title or "evenement", flags=re.UNICODE)
    safe_title = re.sub(r"\s+", "-", safe_title.strip())
    safe_title = safe_title[:50] or "evenement"
    filename = f"participants-{event.id}-{safe_title}.xlsx"

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ============================================================
# FORMATIONS — inscriptions
# ============================================================

@router.get(
    "/api/trainings/{training_id}/registrations",
    response_model=List[RegistrationOut],
)
def list_training_registrations(
    training_id: int,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    training = db.query(Training).filter(Training.id == training_id).first()
    if not training:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Formation introuvable")

    return [
        RegistrationOut(
            id=reg.id,
            status=reg.status,
            payment_status=reg.payment_status,
            presence=reg.presence,
            registered_at=reg.registered_at.isoformat(),
            participant_first_name=reg.participant.first_name,
            participant_last_name=reg.participant.last_name,
            participant_email=reg.participant.email,
            participant_phone=reg.participant.phone,
            participant_organization=reg.participant.organization,
        )
        for reg in training.registrations
    ]


@router.patch(
    "/api/trainings/{training_id}/registrations/{registration_id}",
    response_model=RegistrationOut,
)
def update_training_registration(
    training_id: int,
    registration_id: int,
    payload: RegistrationUpdate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    reg = (
        db.query(Registration)
        .filter(
            Registration.id == registration_id,
            Registration.activity_id == training_id,
        )
        .first()
    )
    if not reg:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Inscription introuvable")

    training = db.query(Training).filter(Training.id == training_id).first()
    if not training:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Formation introuvable")

    send_confirmation_email = False

    if payload.status is not None:
        old_status = reg.status
        new_status = payload.status
        reg.status = new_status

        if new_status == "confirmed" and old_status != "confirmed":
            reg.confirmed_at = datetime.now(timezone.utc)
            send_confirmation_email = True
        elif new_status != "confirmed":
            reg.confirmed_at = None

    if payload.payment_status is not None:
        reg.payment_status = payload.payment_status

    if payload.presence is not None:
        reg.presence = payload.presence

    db.commit()
    db.refresh(reg)

    if send_confirmation_email:
        recipient_name = f"{reg.participant.first_name} {reg.participant.last_name}".strip()
        activity_date = training.start_datetime.strftime("%d/%m/%Y à %H:%M")

        pdf_buffer, pdf_filename = build_training_sheet_pdf(training)
        pdf_content = pdf_buffer.getvalue()

        background_tasks.add_task(
            send_registration_confirmation_email,
            reg.participant.email,
            recipient_name,
            training.title,
            activity_date,
            training.location,
            pdf_content,
            pdf_filename,
        )

        if training.is_paid and reg.payment_status != "paid":
            payment_pdf_buffer, payment_pdf_filename = build_payment_notice_pdf(training, reg)
            payment_pdf_content = payment_pdf_buffer.getvalue()
            amount = f"{training.price:.2f}"

            background_tasks.add_task(
                send_payment_notice_email,
                reg.participant.email,
                recipient_name,
                training.title,
                amount,
                payment_pdf_content,
                payment_pdf_filename,
            )

    return RegistrationOut(
        id=reg.id,
        status=reg.status,
        payment_status=reg.payment_status,
        presence=reg.presence,
        registered_at=reg.registered_at.isoformat(),
        participant_first_name=reg.participant.first_name,
        participant_last_name=reg.participant.last_name,
        participant_email=reg.participant.email,
        participant_phone=reg.participant.phone,
        participant_organization=reg.participant.organization,
    )


@router.post("/api/public/trainings/token/{token}/register", status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
async def public_register_training(
    request: Request,
    token: str,
    payload: PublicRegistrationCreate,
    db: Session = Depends(get_db),
):
    training = (
        db.query(Training)
        .filter(Training.public_token == token, Training.status == ActivityStatus.PUBLISHED)
        .first()
    )
    if not training:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Formation introuvable ou non publiée")

    lock_activity_for_registration(db, training.id)
    if training.capacity_max and len(training.registrations) >= training.capacity_max:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Capacité maximale atteinte pour cette formation.")

    participant = (
        db.query(Participant).filter(Participant.email == payload.email.lower()).first()
    )

    if not participant:
        participant = Participant(
            first_name=payload.first_name,
            last_name=payload.last_name,
            email=payload.email.lower(),
            phone=payload.phone,
            organization=payload.organization,
            role=payload.role,
        )
        db.add(participant)
        db.flush()

    already_registered = (
        db.query(Registration)
        .filter(
            Registration.participant_id == participant.id,
            Registration.activity_id == training.id,
        )
        .first()
    )
    if already_registered:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Vous êtes déjà inscrit à cette formation.")

    registration = Registration(
        participant_id=participant.id,
        activity_id=training.id,
        status="pending",
        payment_status="pending",
        custom_answers=payload.custom_answers or None,
    )
    participant_id = participant.id
    db.add(registration)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if db.query(Registration).filter(
            Registration.participant_id == participant_id,
            Registration.activity_id == training.id,
        ).first():
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "Vous êtes déjà inscrit à cette formation.",
            ) from exc
        raise
    db.refresh(registration)
        # Envoyer une notification aux administrateurs connectés
    await notification_manager.broadcast({
        "type": "new_registration",
        "title": "Nouvelle inscription",
        "message": (
            f"{payload.first_name} {payload.last_name} "
            f"s'est inscrit(e) à la formation : {training.title}"
        ),
        "activity_type": "training",
        "activity_id": training.id,
        "registration_id": registration.id,
    })

    return {
        "message": "Inscription enregistrée avec succès.",
        "payment_required": True,
        "payment_status": registration.payment_status,
    }


@router.get("/api/registrations/training/{training_id}/export.xlsx")
def export_training_participants_excel(
    training_id: int,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    training = db.query(Training).filter(Training.id == training_id).first()
    if not training:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Formation introuvable")

    registrations = (
        db.query(Registration)
        .join(Participant)
        .filter(Registration.activity_id == training_id)
        .order_by(Registration.registered_at.asc())
        .all()
    )

    workbook = Workbook()
    worksheet = workbook.active
    worksheet.title = "Participants"

    headers = [
        "Nom", "Prénom", "Email", "Téléphone", "Organisation",
        "Fonction", "Statut", "Présence", "Date d'inscription", "Paiement",
    ]

    status_labels = {"pending": "En attente", "confirmed": "Confirmé"}
    payment_status_labels = {"pending": "En attente", "paid": "Payé"}

    custom_fields = []
    for field in (training.registration_fields or []):
        key = field.get("key")
        label = field.get("label") or key
        if key:
            custom_fields.append({"key": key, "label": label})

    headers.extend(field["label"] for field in custom_fields)

    for column_index, header in enumerate(headers, start=1):
        cell = worksheet.cell(row=1, column=column_index, value=header)
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill(fill_type="solid", fgColor="DD001F")
        cell.alignment = Alignment(horizontal="center", vertical="center")

    worksheet.freeze_panes = "A2"

    for row_index, registration in enumerate(registrations, start=2):
        participant = registration.participant
        presence_value = ""
        if registration.presence is True:
            presence_value = "Présent"
        elif registration.presence is False:
            presence_value = "Absent"

        registered_at = registration.registered_at
        if registered_at:
            registered_at = registered_at.strftime("%d/%m/%Y %H:%M")

        row = [
            participant.last_name or "",
            participant.first_name or "",
            participant.email or "",
            participant.phone or "",
            participant.organization or "",
            participant.role or "",
            status_labels.get(registration.status, registration.status or ""),
            presence_value,
            registered_at or "",
            payment_status_labels.get(registration.payment_status, registration.payment_status or ""),
        ]

        custom_answers = registration.custom_answers or {}
        for field in custom_fields:
            value = custom_answers.get(field["key"], "")
            if value is None:
                value = ""
            if isinstance(value, (list, dict)):
                value = str(value)
            row.append(value)

        for column_index, value in enumerate(row, start=1):
            cell = worksheet.cell(row=row_index, column=column_index, value=value)
            cell.alignment = Alignment(vertical="center")

    for column_cells in worksheet.columns:
        max_length = 0
        column_letter = get_column_letter(column_cells[0].column)
        for cell in column_cells:
            value = str(cell.value) if cell.value is not None else ""
            max_length = max(max_length, len(value))
        worksheet.column_dimensions[column_letter].width = min(max(max_length + 2, 12), 40)

    worksheet.row_dimensions[1].height = 25

    output = io.BytesIO()
    workbook.save(output)
    output.seek(0)

    safe_title = re.sub(r"[^\w\s-]", "", training.title or "formation", flags=re.UNICODE)
    safe_title = re.sub(r"\s+", "-", safe_title.strip())
    safe_title = safe_title[:50] or "formation"
    filename = f"participants-{training.id}-{safe_title}.xlsx"

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ============================================================
# WEBINAIRES — inscriptions
# ============================================================

@router.get(
    "/api/webinars/{webinar_id}/registrations",
    response_model=List[RegistrationOut],
)
def list_webinar_registrations(
    webinar_id: int,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    webinar = db.query(Webinar).filter(Webinar.id == webinar_id).first()
    if not webinar:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Webinaire introuvable")

    return [
        RegistrationOut(
            id=reg.id,
            status=reg.status,
            payment_status=reg.payment_status,
            presence=reg.presence,
            registered_at=reg.registered_at.isoformat(),
            participant_first_name=reg.participant.first_name,
            participant_last_name=reg.participant.last_name,
            participant_email=reg.participant.email,
            participant_phone=reg.participant.phone,
            participant_organization=reg.participant.organization,
        )
        for reg in webinar.registrations
    ]


@router.patch(
    "/api/webinars/{webinar_id}/registrations/{registration_id}",
    response_model=RegistrationOut,
)
def update_webinar_registration(
    webinar_id: int,
    registration_id: int,
    payload: RegistrationUpdate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    reg = (
        db.query(Registration)
        .filter(
            Registration.id == registration_id,
            Registration.activity_id == webinar_id,
        )
        .first()
    )
    if not reg:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Inscription introuvable")

    webinar = db.query(Webinar).filter(Webinar.id == webinar_id).first()
    if not webinar:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Webinaire introuvable")

    send_confirmation_email = False

    if payload.status is not None:
        old_status = reg.status
        new_status = payload.status
        reg.status = new_status

        if new_status == "confirmed" and old_status != "confirmed":
            reg.confirmed_at = datetime.now(timezone.utc)
            send_confirmation_email = True
        elif new_status != "confirmed":
            reg.confirmed_at = None

    if payload.payment_status is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Le suivi du paiement n'est pas disponible pour un webinaire gratuit.",
        )

    if payload.presence is not None:
        reg.presence = payload.presence

    db.commit()
    db.refresh(reg)

    if send_confirmation_email:
        recipient_name = f"{reg.participant.first_name} {reg.participant.last_name}".strip()
        activity_date = webinar.start_datetime.strftime("%d/%m/%Y à %H:%M")

        pdf_buffer, pdf_filename = build_webinar_sheet_pdf(webinar)
        pdf_content = pdf_buffer.getvalue()

        background_tasks.add_task(
            send_webinar_confirmation_email,
            recipient_email=reg.participant.email,
            recipient_name=recipient_name,
            webinar_title=webinar.title,
            activity_date=activity_date,
            platform=webinar.platform,
            meeting_url=webinar.meeting_url,
            meeting_password=webinar.meeting_password,
            access_instructions=webinar.access_instructions,
            attachment_content=pdf_content,
            attachment_name=pdf_filename,
        )

    return RegistrationOut(
        id=reg.id,
        status=reg.status,
        payment_status=reg.payment_status,
        presence=reg.presence,
        registered_at=reg.registered_at.isoformat(),
        participant_first_name=reg.participant.first_name,
        participant_last_name=reg.participant.last_name,
        participant_email=reg.participant.email,
        participant_phone=reg.participant.phone,
        participant_organization=reg.participant.organization,
    )


@router.post("/api/public/webinars/token/{token}/register", status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
async def public_register_webinar(
    request: Request,
    token: str,
    payload: PublicRegistrationCreate,
    db: Session = Depends(get_db),
):
    webinar = (
        db.query(Webinar)
        .filter(Webinar.public_token == token, Webinar.status == ActivityStatus.PUBLISHED)
        .first()
    )
    if not webinar:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Webinaire introuvable ou non publié")

    lock_activity_for_registration(db, webinar.id)
    if webinar.capacity_max and len(webinar.registrations) >= webinar.capacity_max:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Capacité maximale atteinte pour ce webinaire.")

    participant = (
        db.query(Participant).filter(Participant.email == payload.email.lower()).first()
    )

    if not participant:
        participant = Participant(
            first_name=payload.first_name,
            last_name=payload.last_name,
            email=payload.email.lower(),
            phone=payload.phone,
            organization=payload.organization,
            role=payload.role,
        )
        db.add(participant)
        db.flush()

    already_registered = (
        db.query(Registration)
        .filter(
            Registration.participant_id == participant.id,
            Registration.activity_id == webinar.id,
        )
        .first()
    )
    if already_registered:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Vous êtes déjà inscrit à ce webinaire.")

    registration = Registration(
        participant_id=participant.id,
        activity_id=webinar.id,
        status="pending",
        payment_status="pending",
        custom_answers=payload.custom_answers or None,
    )
    participant_id = participant.id
    db.add(registration)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if db.query(Registration).filter(
            Registration.participant_id == participant_id,
            Registration.activity_id == webinar.id,
        ).first():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Vous êtes déjà inscrit à ce webinaire.",
            ) from exc
        raise
    db.refresh(registration)
        # Envoyer une notification aux administrateurs connectés
    await notification_manager.broadcast({
        "type": "new_registration",
        "title": "Nouvelle inscription",
        "message": (
            f"{payload.first_name} {payload.last_name} "
            f"s'est inscrit(e) au webinaire : {webinar.title}"
        ),
        "activity_type": "webinar",
        "activity_id": webinar.id,
        "registration_id": registration.id,
    })

    return {
        "message": "Inscription enregistrée avec succès.",
        "registration_id": registration.id,
        "status": registration.status,
    }


@router.get("/api/registrations/webinar/{webinar_id}/export.xlsx")
def export_webinar_participants_excel(
    webinar_id: int,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    webinar = db.query(Webinar).filter(Webinar.id == webinar_id).first()
    if not webinar:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Webinaire introuvable")

    registrations = (
        db.query(Registration)
        .join(Participant)
        .filter(Registration.activity_id == webinar_id)
        .order_by(Registration.registered_at.asc())
        .all()
    )

    workbook = Workbook()
    worksheet = workbook.active
    worksheet.title = "Participants"

    headers = [
        "Nom", "Prénom", "Email", "Téléphone",
        "Organisation", "Fonction", "Statut",
        "Présence", "Date d'inscription",
    ]

    status_labels = {"pending": "En attente", "confirmed": "Confirmé"}

    custom_fields = []
    for field in (webinar.registration_fields or []):
        key = field.get("key")
        label = field.get("label") or key
        if key:
            custom_fields.append({"key": key, "label": label})

    headers.extend(field["label"] for field in custom_fields)

    for column_index, header in enumerate(headers, start=1):
        cell = worksheet.cell(row=1, column=column_index, value=header)
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill(fill_type="solid", fgColor="DD001F")
        cell.alignment = Alignment(horizontal="center", vertical="center")

    worksheet.freeze_panes = "A2"

    for row_index, registration in enumerate(registrations, start=2):
        participant = registration.participant
        presence_value = ""
        if registration.presence is True:
            presence_value = "Présent"
        elif registration.presence is False:
            presence_value = "Absent"

        registered_at = registration.registered_at
        if registered_at:
            registered_at = registered_at.strftime("%d/%m/%Y %H:%M")

        row = [
            participant.last_name or "",
            participant.first_name or "",
            participant.email or "",
            participant.phone or "",
            participant.organization or "",
            participant.role or "",
            status_labels.get(registration.status, registration.status or ""),
            presence_value,
            registered_at or "",
        ]

        custom_answers = registration.custom_answers or {}
        for field in custom_fields:
            value = custom_answers.get(field["key"], "")
            if value is None:
                value = ""
            if isinstance(value, (list, dict)):
                value = str(value)
            row.append(value)

        for column_index, value in enumerate(row, start=1):
            cell = worksheet.cell(row=row_index, column=column_index, value=value)
            cell.alignment = Alignment(vertical="center")

    for column_cells in worksheet.columns:
        max_length = 0
        column_letter = get_column_letter(column_cells[0].column)
        for cell in column_cells:
            value = str(cell.value) if cell.value is not None else ""
            max_length = max(max_length, len(value))
        worksheet.column_dimensions[column_letter].width = min(max(max_length + 2, 12), 40)

    worksheet.row_dimensions[1].height = 25

    output = io.BytesIO()
    workbook.save(output)
    output.seek(0)

    safe_title = re.sub(r"[^\w\s-]", "", webinar.title or "webinaire", flags=re.UNICODE)
    safe_title = re.sub(r"\s+", "-", safe_title.strip())
    safe_title = safe_title[:50] or "webinaire"
    filename = f"participants-{webinar.id}-{safe_title}.xlsx"

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
