from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_
from typing import Optional, List

from app.database.database import get_db
from app.models.event import Event
from app.models.speaker import Speaker
from app.models.program_item import ProgramItem
from app.models.activity import ActivityStatus
from app.models.administrator import Administrator
from app.schemas.event import EventCreate, EventOut, EventListOut, PublicEventOut
from app.api.deps import get_current_admin
import os
import uuid
from fastapi import UploadFile, File
 
UPLOAD_DIR = "uploads/events"
os.makedirs(UPLOAD_DIR, exist_ok=True)
 
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_IMAGE_SIZE_MB = 5

router = APIRouter(prefix="/api/events", tags=["events"])


@router.post("/", response_model=EventOut, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreate,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    event = Event(
        title=payload.title,
        description=payload.description,
        image=payload.image,
        category=payload.category,
        start_datetime=payload.start_datetime,
        end_datetime=payload.end_datetime,
        location=payload.location,
        city=payload.city,
        language=payload.language,
        target_audience=payload.target_audience,
        organizer=payload.organizer,
        contact=payload.contact,
        capacity_max=payload.capacity_max,
        # Informations de paiement
        is_paid=payload.is_paid,
        price=payload.price,
        payment_method=payload.payment_method,
        payment_beneficiary=payload.payment_beneficiary,
        payment_bank=payload.payment_bank,
        payment_rib=payload.payment_rib,
        payment_swift=payload.payment_swift,
        payment_due_date=payload.payment_due_date,
        payment_instructions=payload.payment_instructions,
        status=payload.status,
        registration_fields=[f.model_dump() for f in payload.registration_fields] if payload.registration_fields else None,  # ← ajouté
        administrator_id=current_admin.id,
    )

    for speaker_data in payload.speakers:
        event.speakers.append(Speaker(**speaker_data.model_dump()))

    for item_data in payload.program_items:
        event.program_items.append(ProgramItem(**item_data.model_dump()))

    db.add(event)
    db.commit()
    db.refresh(event)

    return event


@router.get("/", response_model=List[EventListOut])
def list_events(
    status_filter: Optional[ActivityStatus] = Query(None, alias="status"),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    query = db.query(Event).options(joinedload(Event.registrations))

    if status_filter:
        query = query.filter(Event.status == status_filter)

    if search:
        query = query.filter(Event.title.ilike(f"%{search}%"))

    events = query.order_by(Event.start_datetime.desc()).all()

    return [
        EventListOut(
            id=e.id,
            title=e.title,
            category=e.category,
            start_datetime=e.start_datetime,
            location=e.location,
            status=e.status,
            capacity_max=e.capacity_max,
            registrations_count=len(e.registrations),
        )
        for e in events
    ]

@router.post("/{event_id}/image", response_model=EventOut)
def upload_event_image(
    event_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Événement introuvable")
 
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Format d'image non supporté (jpeg, png ou webp uniquement).",
        )
 
    contents = file.file.read()
    if len(contents) > MAX_IMAGE_SIZE_MB * 1024 * 1024:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"L'image dépasse la taille maximale de {MAX_IMAGE_SIZE_MB} Mo.",
        )
 
    ext = file.filename.rsplit(".", 1)[-1].lower()
    filename = f"{uuid.uuid4().hex}.{ext}"
    path = os.path.join(UPLOAD_DIR, filename)
 
    with open(path, "wb") as f:
        f.write(contents)
 
    # Supprime l'ancienne image si elle existe, pour ne pas accumuler des fichiers orphelins
    if event.image:
        old_path = event.image.lstrip("/")
        if os.path.exists(old_path):
            os.remove(old_path)
 
    event.image = f"/uploads/events/{filename}"
    db.commit()
    db.refresh(event)
 
    return event
 
 
@router.get("/{event_id}", response_model=EventOut)
def get_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Événement introuvable")
    return event
 
 
# ---------------------------------------------------------------------------
# Endpoint PUBLIC (sans authentification) : utilisé par la page d'inscription
# accessible via le lien ou le QR code partagés après création de l'événement.
# IMPORTANT : mets cette route dans un routeur SANS Depends(get_current_admin),
# ou colle-la dans events.py mais sans la dépendance current_admin (comme ici).
# ---------------------------------------------------------------------------
@router.get("/public/token/{token}", response_model=PublicEventOut)
def get_public_event_by_token(token: str, db: Session = Depends(get_db)):
    event = (
        db.query(Event)
        .filter(Event.public_token == token, Event.status == ActivityStatus.PUBLISHED)
        .first()
    )
    if not event:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND, "Événement introuvable ou non publié"
        )
    return event
@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Événement introuvable")

    # Supprime le fichier image sur le disque pour ne pas laisser d'orphelin
    if event.image:
        image_path = event.image.lstrip("/")
        if os.path.exists(image_path):
            os.remove(image_path)

    db.delete(event)
    db.commit()
    return None
@router.put("/{event_id}", response_model=EventOut)
def update_event(
    event_id: int,
    payload: EventCreate,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    event = db.query(Event).filter(Event.id == event_id).first()
    if not event:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Événement introuvable")

    event.title = payload.title
    event.description = payload.description
    event.category = payload.category
    event.start_datetime = payload.start_datetime
    event.end_datetime = payload.end_datetime
    event.location = payload.location
    event.city = payload.city
    event.language = payload.language
    event.target_audience = payload.target_audience
    event.organizer = payload.organizer
    event.contact = payload.contact
    event.capacity_max = payload.capacity_max
    event.is_paid = payload.is_paid
    event.price = payload.price
    event.payment_method = payload.payment_method
    event.payment_beneficiary = payload.payment_beneficiary
    event.payment_bank = payload.payment_bank
    event.payment_rib = payload.payment_rib
    event.payment_swift = payload.payment_swift
    event.payment_due_date = payload.payment_due_date
    event.payment_instructions = payload.payment_instructions
    event.registration_fields = (
        [f.model_dump() for f in payload.registration_fields]
        if payload.registration_fields
        else None
    )

    # Remplace entièrement les intervenants et le programme
    event.speakers.clear()
    for speaker_data in payload.speakers:
        event.speakers.append(Speaker(**speaker_data.model_dump()))

    event.program_items.clear()
    for item_data in payload.program_items:
        event.program_items.append(ProgramItem(**item_data.model_dump()))

    db.commit()
    db.refresh(event)
    return event
