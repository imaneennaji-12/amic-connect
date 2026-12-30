from pydantic import (
    BaseModel,
    ConfigDict,
    field_validator,
    model_validator,
    Field,
)
from typing import Optional, List
from datetime import datetime, date
from decimal import Decimal

from app.models.activity import ActivityStatus
from app.schemas.speaker import SpeakerCreate, SpeakerOut
from app.schemas.program_item import ProgramItemCreate, ProgramItemOut


class RegistrationFieldConfig(BaseModel):
    key: str
    label: str
    type: str  # "text" | "email" | "tel"
    required: bool


class EventCreate(BaseModel):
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
    # Informations de paiement
    # =========================
    is_paid: bool = False
    price: Optional[Decimal] = None
    payment_method: Optional[str] = None
    payment_beneficiary: Optional[str] = None
    payment_bank: Optional[str] = None
    payment_rib: Optional[str] = None
    payment_swift: Optional[str] = None
    payment_due_date: Optional[date] = None
    payment_instructions: Optional[str] = None

    status: ActivityStatus = ActivityStatus.DRAFT
    registration_fields: Optional[List[RegistrationFieldConfig]] = None

    speakers: List[SpeakerCreate] = Field(default_factory=list)
    program_items: List[ProgramItemCreate] = Field(default_factory=list)

    @field_validator("end_datetime")
    @classmethod
    def end_after_start(cls, v, info):
        start = info.data.get("start_datetime")

        if v and start and v < start:
            raise ValueError(
                "La date de fin doit être après la date de début."
            )

        return v

    @model_validator(mode="after")
    def validate_payment(self):
        if self.is_paid:
            if self.price is None or self.price <= 0:
                raise ValueError(
                    "Un prix valide est requis pour un événement payant."
                )

            if not self.payment_beneficiary:
                raise ValueError(
                    "Le bénéficiaire du paiement est requis pour un événement payant."
                )

            if not self.payment_bank:
                raise ValueError(
                    "La banque est requise pour un événement payant."
                )

            if not self.payment_rib:
                raise ValueError(
                    "Le RIB est requis pour un événement payant."
                )

        else:
            self.price = None
            self.payment_method = None
            self.payment_beneficiary = None
            self.payment_bank = None
            self.payment_rib = None
            self.payment_swift = None
            self.payment_due_date = None
            self.payment_instructions = None

        return self


class EventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    public_token: str

    title: str
    description: Optional[str]
    category: Optional[str]
    image: Optional[str] = None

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
    # Informations de paiement
    # =========================
    is_paid: bool
    price: Optional[Decimal]
    payment_method: Optional[str]
    payment_beneficiary: Optional[str]
    payment_bank: Optional[str]
    payment_rib: Optional[str]
    payment_swift: Optional[str]
    payment_due_date: Optional[date]
    payment_instructions: Optional[str]

    status: ActivityStatus
    created_at: datetime

    registration_fields: Optional[List[RegistrationFieldConfig]] = None

    registrations_count: int = 0

    speakers: List[SpeakerOut] = []
    program_items: List[ProgramItemOut] = []


class PublicEventOut(BaseModel):
    """Champs nécessaires à l'inscription publique d'un événement."""

    model_config = ConfigDict(from_attributes=True)

    title: str
    description: Optional[str] = None
    image: Optional[str] = None
    start_datetime: datetime
    location: Optional[str] = None
    registration_fields: Optional[List[RegistrationFieldConfig]] = None


class EventListOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    category: Optional[str]
    start_datetime: datetime
    location: Optional[str]
    status: ActivityStatus
    capacity_max: Optional[int]
    registrations_count: int = 0
