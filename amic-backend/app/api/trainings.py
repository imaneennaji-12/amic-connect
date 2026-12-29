from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status, Form
from sqlalchemy.orm import Session, joinedload
from pydantic import BaseModel
import os

from fastapi import File, UploadFile
from app.database.database import get_db
from app.models.activity import ActivityStatus
from app.models.training import Training
from app.models.administrator import Administrator

from app.schemas.training import (
    TrainingCreate,
    TrainingOut,
    TrainingListOut,
    PublicTrainingOut,
)
from app.models.speaker import Speaker
from app.models.program_item import ProgramItem

from app.api.deps import get_current_admin
from app.services.upload_validation import (
    parse_activity_payload,
    read_validated_image,
    remove_stored_image,
    store_image,
)

class StatusUpdate(BaseModel):
    status: ActivityStatus
router = APIRouter(
    prefix="/api/trainings",
    tags=["trainings"],
)
UPLOAD_DIR = "uploads/trainings"
MAX_IMAGE_SIZE_MB = 5

# =========================================================
# CRÉER UNE FORMATION
# =========================================================

@router.post(
    "/",
    response_model=TrainingOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_training(
    payload: str = Form(...),
    file: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    payload = parse_activity_payload(payload, TrainingCreate)
    if file is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="L'image de couverture est obligatoire pour créer une formation.",
        )
    contents, extension = await read_validated_image(
        file,
        max_size_bytes=MAX_IMAGE_SIZE_MB * 1024 * 1024,
    )
    image_url, image_path = store_image(contents, extension, UPLOAD_DIR)

    training = Training(
        type="training",

        # Informations générales
        title=payload.title,
        description=payload.description,
        category=payload.category,
        image=image_url,
        start_datetime=payload.start_datetime,
        end_datetime=payload.end_datetime,
        location=payload.location,
        city=payload.city,
        language=payload.language,
        target_audience=payload.target_audience,
        organizer=payload.organizer,
        contact=payload.contact,
        capacity_max=payload.capacity_max,

        # Paiement
        # Une formation est toujours payante
        is_paid=True,
        price=payload.price,
        payment_method="bank_transfer",
        payment_beneficiary=payload.payment_beneficiary,
        payment_bank=payload.payment_bank,
        payment_rib=payload.payment_rib,
        payment_swift=payload.payment_swift,
        payment_due_date=payload.payment_due_date,
        payment_instructions=payload.payment_instructions,

        # Inscription
        registration_fields=(
            [field.model_dump() for field in payload.registration_fields]
            if payload.registration_fields
            else None
        ),

        # Programme
        program_description=payload.program_description,

        # Statut
        status=payload.status,

        # Administrateur
        administrator_id=current_admin.id,
    )

    # =====================================================
    # INTERVENANTS
    # =====================================================

    for speaker_data in payload.speakers:
        training.speakers.append(
            Speaker(
                **speaker_data.model_dump()
            )
        )

    # =====================================================
    # PROGRAMME
    # =====================================================

    for item_data in payload.program_items:
        training.program_items.append(
            ProgramItem(
                **item_data.model_dump()
            )
        )

    try:
        db.add(training)
        db.commit()
        db.refresh(training)
    except Exception:
        db.rollback()
        remove_stored_image(image_path)
        raise

    return training


# =========================================================
# LISTE DES FORMATIONS
# =========================================================
@router.post(
    "/{training_id}/image",
)
async def upload_training_image(
    training_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    training = (
        db.query(Training)
        .filter(Training.id == training_id)
        .first()
    )

    if not training:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Formation introuvable",
        )

    max_size = MAX_IMAGE_SIZE_MB * 1024 * 1024
    contents, extension = await read_validated_image(file, max_size_bytes=max_size)

    image_url, filepath = store_image(contents, extension, UPLOAD_DIR)

    old_path = str(training.image).lstrip("/") if training.image else None
    training.image = image_url
    try:
        db.commit()
        db.refresh(training)
    except Exception:
        db.rollback()
        remove_stored_image(filepath)
        raise
    if old_path and os.path.isfile(old_path):
        try:
            os.remove(old_path)
        except OSError:
            pass

    return {
        "message": "Image de la formation enregistrée avec succès.",
        "image": training.image,
    }
@router.get(
    "/",
    response_model=List[TrainingListOut],
)
def list_trainings(
    status_filter: Optional[ActivityStatus] = Query(
        None,
        alias="status",
    ),
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    query = (
        db.query(Training)
        .options(
            joinedload(Training.registrations)
        )
    )

    if status_filter:
        query = query.filter(
            Training.status == status_filter
        )

    if search:
        query = query.filter(
            Training.title.ilike(f"%{search}%")
        )

    trainings = query.order_by(
        Training.start_datetime.desc()
    ).all()

    return [
        TrainingListOut(
            id=training.id,
            title=training.title,
            category=training.category,
            start_datetime=training.start_datetime,
            location=training.location,
            status=training.status,
            capacity_max=training.capacity_max,
            registrations_count=len(training.registrations),
        )
        for training in trainings
    ]


# =========================================================
# DÉTAIL D'UNE FORMATION
# =========================================================
@router.get("/public/{token}", response_model=PublicTrainingOut)
def get_public_training(
    token: str,
    db: Session = Depends(get_db),
):
    training = (
        db.query(Training)
        .filter(
            Training.public_token == token,
            Training.status == ActivityStatus.PUBLISHED,
        )
        .first()
    )

    if not training:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Formation introuvable ou non publiée",
        )

    return training
@router.get(
    "/{training_id}",
    response_model=TrainingOut,
)
def get_training(
    training_id: int,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    training = (
        db.query(Training)
        .options(
            joinedload(Training.registrations),
            joinedload(Training.speakers),
            joinedload(Training.program_items),
        )
        .filter(Training.id == training_id)
        .first()
    )

    if not training:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Formation introuvable",
        )

    return training

@router.delete(
    "/{training_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_training(
        training_id: int,
        db: Session = Depends(get_db),
        current_admin: Administrator = Depends(get_current_admin),
    ):
    training = (
        db.query(Training)
        .filter(Training.id == training_id)
        .first()
    )

    if not training:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Formation introuvable",
        )

    db.delete(training)
    db.commit()

    return None


@router.put(
    "/{training_id}",
    response_model=TrainingOut,
)
def update_training(
    training_id: int,
    payload: TrainingCreate,
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    training = (
        db.query(Training)
        .filter(Training.id == training_id)
        .first()
    )

    if not training:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Formation introuvable",
        )

    training.title = payload.title
    training.description = payload.description
    training.category = payload.category
    training.start_datetime = payload.start_datetime
    training.end_datetime = payload.end_datetime
    training.location = payload.location
    training.city = payload.city
    training.language = payload.language
    training.target_audience = payload.target_audience
    training.organizer = payload.organizer
    training.contact = payload.contact
    training.capacity_max = payload.capacity_max

    # Paiement — toujours applicable pour une formation
    training.price = payload.price
    training.payment_beneficiary = payload.payment_beneficiary
    training.payment_bank = payload.payment_bank
    training.payment_rib = payload.payment_rib
    training.payment_swift = payload.payment_swift
    training.payment_due_date = payload.payment_due_date
    training.payment_instructions = payload.payment_instructions

    training.registration_fields = (
        [f.model_dump() for f in payload.registration_fields]
        if payload.registration_fields
        else None
    )

    training.program_description = payload.program_description

    # Remplace entièrement les intervenants et le programme
    training.speakers.clear()
    for speaker_data in payload.speakers:
        training.speakers.append(Speaker(**speaker_data.model_dump()))

    training.program_items.clear()
    for item_data in payload.program_items:
        training.program_items.append(ProgramItem(**item_data.model_dump()))

    db.commit()
    db.refresh(training)
    return training
