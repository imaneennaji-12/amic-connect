from typing import Optional
from pydantic import BaseModel
from fastapi import APIRouter, Depends, HTTPException, Query, status, Form
from sqlalchemy.orm import Session, joinedload
import os
import uuid
from fastapi import UploadFile, File
from app.models.speaker import Speaker
from app.database.database import get_db
from app.models.activity import ActivityStatus
from app.models.webinar import Webinar
from app.models.speaker import Speaker
from app.schemas.webinar import (
    WebinarCreate,
    WebinarOut,
    WebinarListOut,
    PublicWebinarOut,
)

# À adapter selon l'emplacement réel de ta dépendance admin
from app.api.deps import get_current_admin
from app.services.upload_validation import (
    parse_activity_payload,
    read_validated_image,
    remove_stored_image,
    store_image,
)


router = APIRouter(
    prefix="/api/webinars",
    tags=["webinars"],
)
SPEAKER_UPLOAD_DIR = "uploads/speakers"
UPLOAD_DIR = "uploads/webinars"
os.makedirs(SPEAKER_UPLOAD_DIR, exist_ok=True)
SPEAKER_MAX_SIZE_MB = 5

# ============================================================
# CRÉER UN WEBINAIRE
# ============================================================

@router.post(
    "/",
    response_model=WebinarOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_webinar(
    payload: str = Form(...),
    file: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    current_admin=Depends(get_current_admin),
):
    payload = parse_activity_payload(payload, WebinarCreate)
    if file is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="L'image de couverture est obligatoire pour créer un webinaire.",
        )
    contents, extension = await read_validated_image(
        file,
        max_size_bytes=SPEAKER_MAX_SIZE_MB * 1024 * 1024,
    )
    image_url, image_path = store_image(contents, extension, UPLOAD_DIR)

    webinar = Webinar(
        # Champs communs Activity
        type="webinar",
        title=payload.title,
        subtitle=payload.subtitle,
        description=payload.description,
        category=payload.category,
        image=image_url,
        start_datetime=payload.start_datetime,
        end_datetime=payload.end_datetime,
        location="En ligne",
        city=None,
        language=payload.language,
        target_audience=payload.target_audience,
        organizer=payload.organizer,
        contact=payload.contact,
        capacity_max=payload.capacity_max,

        # IMPORTANT :
        # tous les webinaires sont gratuits
        is_paid=False,
        price=None,

        # Champs propres au webinaire
        platform=payload.platform,
        meeting_url=payload.meeting_url,
        meeting_password=payload.meeting_password,
        access_instructions=payload.access_instructions,

        agenda=payload.agenda,
        key_topics=payload.key_topics,
        objectives=payload.objectives,

        # Inscription
        registration_fields=(
            [field.model_dump() for field in payload.registration_fields]
            if payload.registration_fields
            else None
        ),

        # Statut
        status=payload.status,

        # Administrateur créateur
        administrator_id=current_admin.id,
    )

    # --------------------------------------------------------
    # Intervenants
    # --------------------------------------------------------

    for speaker_data in payload.speakers:
        webinar.speakers.append(
            Speaker(
                **speaker_data.model_dump()
            )
        )

    try:
        db.add(webinar)
        db.commit()
        db.refresh(webinar)
    except Exception:
        db.rollback()
        remove_stored_image(image_path)
        raise

    return webinar


@router.post("/{webinar_id}/image")
async def upload_webinar_image(
    webinar_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_admin=Depends(get_current_admin),
):
    webinar = db.query(Webinar).filter(Webinar.id == webinar_id).first()
    if not webinar:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Webinaire introuvable")

    contents, extension = await read_validated_image(
        file,
        max_size_bytes=SPEAKER_MAX_SIZE_MB * 1024 * 1024,
    )
    image_url, image_path = store_image(contents, extension, UPLOAD_DIR)
    old_path = webinar.image.lstrip("/") if webinar.image else None
    webinar.image = image_url
    try:
        db.commit()
        db.refresh(webinar)
    except Exception:
        db.rollback()
        remove_stored_image(image_path)
        raise
    if old_path and os.path.isfile(old_path):
        os.remove(old_path)

    return {"message": "Image du webinaire enregistrée avec succès.", "image": webinar.image}


# ============================================================
# LISTE DES WEBINAIRES
# ============================================================

@router.get(
    "/",
    response_model=list[WebinarListOut],
)
def list_webinars(
    status_filter: Optional[ActivityStatus] = Query(
        default=None,
        alias="status",
    ),
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_admin=Depends(get_current_admin),
):
    query = (
        db.query(Webinar)
        .options(
            joinedload(Webinar.registrations)
        )
    )

    if status_filter is not None:
        query = query.filter(
            Webinar.status == status_filter
        )

    if search:
        query = query.filter(
            Webinar.title.ilike(f"%{search}%")
        )

    webinars = (
        query
        .order_by(Webinar.start_datetime.desc())
        .all()
    )

    return [
        WebinarListOut(
            id=webinar.id,
            title=webinar.title,
            category=webinar.category,
            start_datetime=webinar.start_datetime,
            end_datetime=webinar.end_datetime,
            platform=webinar.platform,
            status=webinar.status,
            capacity_max=webinar.capacity_max,
            registrations_count=len(webinar.registrations),
            is_paid=False,
        )
        for webinar in webinars
    ]

# ============================================================
# WEBINAIRE PUBLIC
# ============================================================

@router.get(
    "/public/{token}",
    response_model=PublicWebinarOut,
)
def get_public_webinar(
    token: str,
    db: Session = Depends(get_db),
):
    webinar = (
        db.query(Webinar)
        .filter(
            Webinar.public_token == token,
            Webinar.status == ActivityStatus.PUBLISHED,
        )
        .first()
    )

    if not webinar:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Webinaire introuvable ou non publié",
        )

    return webinar
# ============================================================
# DÉTAIL D'UN WEBINAIRE
# ============================================================

@router.get(
    "/{webinar_id}",
    response_model=WebinarOut,
)
def get_webinar(
    webinar_id: int,
    db: Session = Depends(get_db),
    current_admin=Depends(get_current_admin),
):
    webinar = (
        db.query(Webinar)
        .options(
            joinedload(Webinar.registrations),
            joinedload(Webinar.speakers),
        )
        .filter(Webinar.id == webinar_id)
        .first()
    )

    if not webinar:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Webinaire introuvable",
        )

    return webinar

# ============================================================
# MODIFIER UN WEBINAIRE
# ============================================================

@router.put(
    "/{webinar_id}",
    response_model=WebinarOut,
)
def update_webinar(
    webinar_id: int,
    payload: WebinarCreate,
    db: Session = Depends(get_db),
    current_admin=Depends(get_current_admin),
):
    webinar = (
        db.query(Webinar)
        .filter(Webinar.id == webinar_id)
        .first()
    )

    if not webinar:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Webinaire introuvable",
        )

    # ========================================================
    # Champs communs Activity
    # ========================================================

    webinar.title = payload.title
    webinar.subtitle = payload.subtitle
    webinar.description = payload.description
    webinar.category = payload.category
    if payload.image is not None:
        webinar.image = payload.image

    webinar.start_datetime = payload.start_datetime
    webinar.end_datetime = payload.end_datetime

    # Un webinaire est toujours en ligne
    webinar.location = "En ligne"
    webinar.city = None

    webinar.language = payload.language
    webinar.target_audience = payload.target_audience
    webinar.organizer = payload.organizer
    webinar.contact = payload.contact
    webinar.capacity_max = payload.capacity_max

    # ========================================================
    # GRATUIT
    # ========================================================

    webinar.is_paid = False
    webinar.price = None

    # ========================================================
    # Accès
    # ========================================================

    webinar.platform = payload.platform
    webinar.meeting_url = payload.meeting_url
    webinar.meeting_password = payload.meeting_password
    webinar.access_instructions = payload.access_instructions

    # ========================================================
    # Contenu
    # ========================================================

    webinar.agenda = payload.agenda
    webinar.key_topics = payload.key_topics
    webinar.objectives = payload.objectives

    # ========================================================
    # Inscription
    # ========================================================

    webinar.registration_fields = (
        [field.model_dump() for field in payload.registration_fields]
        if payload.registration_fields
        else None
    )

    # ========================================================
    # Intervenants
    # ========================================================

    webinar.speakers.clear()

    for index, speaker_data in enumerate(payload.speakers):
        webinar.speakers.append(
            Speaker(
                **speaker_data.model_dump(
                    exclude={"display_order"}
                ),
                display_order=index,
            )
        )

    # ========================================================
    # Statut
    # ========================================================
    #
    # On conserve le statut actuel lors d'une modification.
    # Le statut est géré séparément par /status.
    #

    db.commit()
    db.refresh(webinar)

    return webinar
# ============================================================
# SUPPRIMER UN WEBINAIRE
# ============================================================

@router.delete(
    "/{webinar_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_webinar(
    webinar_id: int,
    db: Session = Depends(get_db),
    current_admin=Depends(get_current_admin),
):
    webinar = (
        db.query(Webinar)
        .filter(Webinar.id == webinar_id)
        .first()
    )

    if not webinar:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Webinaire introuvable",
        )

    db.delete(webinar)
    db.commit()

    return None


# ============================================================
# CHANGER LE STATUT
# ============================================================



class WebinarStatusUpdate(BaseModel):
    status: ActivityStatus


@router.patch(
    "/{webinar_id}/status",
    response_model=WebinarOut,
)
def update_webinar_status(
    webinar_id: int,
    payload: WebinarStatusUpdate,
    db: Session = Depends(get_db),
    current_admin=Depends(get_current_admin),
):
    webinar = (
        db.query(Webinar)
        .filter(Webinar.id == webinar_id)
        .first()
    )

    if not webinar:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Webinaire introuvable",
        )

    current_status = webinar.status
    new_status = payload.status

    allowed_transitions = {
        ActivityStatus.DRAFT: {ActivityStatus.PUBLISHED},
        ActivityStatus.PUBLISHED: {ActivityStatus.COMPLETED},
        ActivityStatus.COMPLETED: set(),
    }

    allowed_next_statuses = allowed_transitions.get(current_status, set())

    if new_status not in allowed_next_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Transition de statut non autorisée : "
                f"{current_status.value} → {new_status.value}. "
                f"Le cycle autorisé est : draft → published → completed."
            ),
        )

    webinar.status = new_status

    db.commit()
    db.refresh(webinar)

    return webinar
@router.post("/speakers/{speaker_id}/photo")
async def upload_speaker_photo(
    speaker_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_admin=Depends(get_current_admin),
):
    speaker = db.query(Speaker).filter(Speaker.id == speaker_id).first()
    if not speaker:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Intervenant introuvable")

    contents, ext = await read_validated_image(
        file,
        max_size_bytes=SPEAKER_MAX_SIZE_MB * 1024 * 1024,
    )
    filename = f"{uuid.uuid4().hex}.{ext}"
    path = os.path.join(SPEAKER_UPLOAD_DIR, filename)

    with open(path, "wb") as f:
        f.write(contents)

    if speaker.photo:
        old_path = speaker.photo.lstrip("/")
        if os.path.exists(old_path):
            os.remove(old_path)

    speaker.photo = f"/uploads/speakers/{filename}"
    db.commit()
    db.refresh(speaker)

    return {"id": speaker.id, "photo": speaker.photo}
