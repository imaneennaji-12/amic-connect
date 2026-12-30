from pydantic import BaseModel, ConfigDict, Field, field_validator
from typing import Optional, List
from datetime import datetime, date
from decimal import Decimal

from app.models.activity import ActivityStatus
from app.schemas.speaker import SpeakerCreate, SpeakerOut
from app.schemas.program_item import ProgramItemCreate, ProgramItemOut


class RegistrationFieldConfig(BaseModel):
    key: str
    label: str
    type: str  # text | email | tel
    required: bool


class TrainingCreate(BaseModel):
    # =========================
    # Informations générales
    # =========================
    title: str
    description: Optional[str] = None
    category: Optional[str] = None
    image: Optional[str] = None

    start_datetime: datetime
    end_datetime: Optional[datetime] = None

    location: Optional[str] = None
    city: Optional[str] = None
    language: Optional[str] = None
    target_audience: Optional[str] = None
    organizer: Optional[str] = None
    contact: Optional[str] = None

    capacity_max: Optional[int] = None

    # =========================
    # Paiement
    # Une formation est toujours payante
    # =========================
    price: Decimal

    payment_method: str = "bank_transfer"

    payment_beneficiary: str
    payment_bank: str
    payment_rib: str
    payment_swift: Optional[str] = None
    payment_due_date: Optional[date] = None
    payment_instructions: Optional[str] = None

    # =========================
    # Statut
    # =========================
    status: ActivityStatus = ActivityStatus.DRAFT

    # =========================
    # Inscription
    # =========================
    registration_fields: Optional[List[RegistrationFieldConfig]] = None

    # =========================
    # Programme
    # =========================
    program_description: Optional[str] = None
    program_items: List[ProgramItemCreate] = Field(default_factory=list)

    # =========================
    # Intervenants
    # =========================
    speakers: List[SpeakerCreate] = Field(default_factory=list)

    # =========================
    # Validations
    # =========================

    @field_validator("end_datetime")
    @classmethod
    def end_after_start(cls, v, info):
        start = info.data.get("start_datetime")

        if v and start and v < start:
            raise ValueError(
                "La date de fin doit être après la date de début."
            )

        return v

    @field_validator("price")
    @classmethod
    def validate_price(cls, v):
        if v <= 0:
            raise ValueError(
                "Le prix de la formation doit être supérieur à 0."
            )
        return v

    @field_validator("payment_method")
    @classmethod
    def validate_payment_method(cls, v):
        if v != "bank_transfer":
            raise ValueError(
                "Le paiement des formations doit obligatoirement être effectué par virement bancaire."
            )
        return v

    @field_validator("payment_beneficiary")
    @classmethod
    def validate_beneficiary(cls, v):
        if not v or not v.strip():
            raise ValueError(
                "Le bénéficiaire du paiement est obligatoire."
            )
        return v

    @field_validator("payment_bank")
    @classmethod
    def validate_bank(cls, v):
        if not v or not v.strip():
            raise ValueError(
                "La banque est obligatoire."
            )
        return v

    @field_validator("payment_rib")
    @classmethod
    def validate_rib(cls, v):
        if not v or not v.strip():
            raise ValueError(
                "Le RIB est obligatoire."
            )
        return v


class TrainingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    public_token: str

    # =========================
    # Informations générales
    # =========================
    title: str
    description: Optional[str]
    category: Optional[str]
    image: Optional[str]

    start_datetime: datetime
    end_datetime: Optional[datetime]

    location: Optional[str]
    city: Optional[str]
    language: Optional[str]
    target_audience: Optional[str]
    organizer: Optional[str]
    contact: Optional[str]

    capacity_max: Optional[int]

    # =========================
    # Paiement
    # =========================
    price: Decimal
    payment_method: str
    payment_beneficiary: str
    payment_bank: str
    payment_rib: str
    payment_swift: Optional[str]
    payment_due_date: Optional[date]
    payment_instructions: Optional[str]

    # =========================
    # Statut
    # =========================
    status: ActivityStatus
    created_at: datetime

    # =========================
    # Programme
    # =========================
    program_description: Optional[str]

    program_items: List[ProgramItemOut] = []

    # =========================
    # Inscription
    # =========================
    registration_fields: Optional[List[RegistrationFieldConfig]] = None

    # =========================
    # Intervenants
    # =========================
    speakers: List[SpeakerOut] = []

    registrations_count: int = 0


class PublicTrainingOut(BaseModel):
    """Champs nécessaires à l'inscription publique à une formation."""

    model_config = ConfigDict(from_attributes=True)

    title: str
    description: Optional[str] = None
    image: Optional[str] = None
    start_datetime: datetime
    location: Optional[str] = None
    registration_fields: Optional[List[RegistrationFieldConfig]] = None


class TrainingListOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    category: Optional[str]
    start_datetime: datetime
    location: Optional[str]
    status: ActivityStatus
    capacity_max: Optional[int]
    registrations_count: int = 0
