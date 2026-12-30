from pydantic import BaseModel, ConfigDict, Field, HttpUrl, field_validator
from typing import Optional, List
from datetime import datetime

from app.models.activity import ActivityStatus
from app.schemas.speaker import SpeakerCreate, SpeakerOut


# ============================================================
# Champs du formulaire d'inscription
# ============================================================

class RegistrationFieldConfig(BaseModel):
    key: str
    label: str
    type: str
    required: bool


# ============================================================
# Création d'un webinaire
# ============================================================

class WebinarCreate(BaseModel):
    # --------------------------------------------------------
    # Informations générales
    # --------------------------------------------------------

    title: str
    subtitle: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    image: Optional[str] = None

    start_datetime: datetime
    end_datetime: Optional[datetime] = None

    language: Optional[str] = None
    target_audience: Optional[str] = None
    organizer: Optional[str] = None
    contact: Optional[str] = None

    capacity_max: Optional[int] = None

    # --------------------------------------------------------
    # Webinaire
    # --------------------------------------------------------

    platform: str
    meeting_url: str
    meeting_password: Optional[str] = None

    access_instructions: Optional[str] = None

    # --------------------------------------------------------
    # Contenu
    # --------------------------------------------------------

    agenda: List[str] = Field(default_factory=list)

    key_topics: List[str] = Field(default_factory=list)

    objectives: List[str] = Field(default_factory=list)

    # --------------------------------------------------------
    # Statut
    # --------------------------------------------------------

    status: ActivityStatus = ActivityStatus.DRAFT

    # --------------------------------------------------------
    # Inscription
    # --------------------------------------------------------

    registration_fields: Optional[
        List[RegistrationFieldConfig]
    ] = None

    # --------------------------------------------------------
    # Intervenants
    # --------------------------------------------------------

    speakers: List[SpeakerCreate] = Field(
        default_factory=list
    )

    # --------------------------------------------------------
    # Validations
    # --------------------------------------------------------

    @field_validator("title")
    @classmethod
    def validate_title(cls, value):
        if not value or not value.strip():
            raise ValueError(
                "Le titre du webinaire est obligatoire."
            )

        return value.strip()

    @field_validator("platform")
    @classmethod
    def validate_platform(cls, value):
        if not value or not value.strip():
            raise ValueError(
                "La plateforme du webinaire est obligatoire."
            )

        return value.strip()

    @field_validator("meeting_url")
    @classmethod
    def validate_meeting_url(cls, value):
        if not value or not value.strip():
            raise ValueError(
                "Le lien du webinaire est obligatoire."
            )

        return value.strip()

    @field_validator("end_datetime")
    @classmethod
    def end_after_start(cls, value, info):
        start = info.data.get("start_datetime")

        if value and start and value < start:
            raise ValueError(
                "La date de fin doit être après la date de début."
            )

        return value

    @field_validator("capacity_max")
    @classmethod
    def validate_capacity(cls, value):
        if value is not None and value <= 0:
            raise ValueError(
                "La capacité doit être supérieure à 0."
            )

        return value


# ============================================================
# Sortie complète
# ============================================================

class WebinarOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    public_token: str

    # --------------------------------------------------------
    # Informations générales
    # --------------------------------------------------------

    title: str
    subtitle: Optional[str] = None
    description: Optional[str]
    category: Optional[str]
    image: Optional[str]

    start_datetime: datetime
    end_datetime: Optional[datetime]

    language: Optional[str]
    target_audience: Optional[str]
    organizer: Optional[str]
    contact: Optional[str]

    capacity_max: Optional[int]

    # --------------------------------------------------------
    # Gratuité
    # --------------------------------------------------------

    is_paid: bool

    # --------------------------------------------------------
    # Webinaire
    # --------------------------------------------------------

    platform: Optional[str]
    meeting_url: Optional[str]
    meeting_password: Optional[str]

    access_instructions: Optional[str]

    # --------------------------------------------------------
    # Contenu
    # --------------------------------------------------------

    agenda: Optional[List[str]]
    key_topics: Optional[List[str]]
    objectives: Optional[List[str]]

    # --------------------------------------------------------
    # Statut
    # --------------------------------------------------------

    status: ActivityStatus
    created_at: datetime

    # --------------------------------------------------------
    # Inscription
    # --------------------------------------------------------

    registration_fields: Optional[
        List[RegistrationFieldConfig]
    ]

    # --------------------------------------------------------
    # Intervenants
    # --------------------------------------------------------

    speakers: List[SpeakerOut] = []

    registrations_count: int = 0


class PublicWebinarOut(BaseModel):
    """Champs publics; les identifiants de réunion restent privés."""

    model_config = ConfigDict(from_attributes=True)

    title: str
    subtitle: Optional[str] = None
    description: Optional[str] = None
    start_datetime: datetime
    platform: Optional[str] = None
    registration_fields: Optional[List[RegistrationFieldConfig]] = None


# ============================================================
# Liste des webinaires
# ============================================================

class WebinarListOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    category: Optional[str]

    start_datetime: datetime
    end_datetime: Optional[datetime]

    platform: Optional[str]

    status: ActivityStatus

    capacity_max: Optional[int]

    registrations_count: int = 0

    is_paid: bool
