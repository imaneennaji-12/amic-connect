from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Enum, Boolean, Numeric, Date
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from sqlalchemy import JSON
import secrets
import enum
from app.database.database import Base

def generate_public_token():
    return secrets.token_urlsafe(24)
class ActivityStatus(str, enum.Enum):
    DRAFT = "draft"
    PUBLISHED = "published"
    COMPLETED = "completed"


class Activity(Base):
    __tablename__ = "activities"

    id = Column(Integer, primary_key=True, index=True)
    type = Column(String(20), nullable=False)
    title = Column(String(255), nullable=False)
    subtitle = Column(String(500), nullable=True)
    description = Column(Text)
    category = Column(String(100))          # ← ajouté
    image = Column(String(255))
    start_datetime = Column(DateTime, nullable=False)
    end_datetime = Column(DateTime)
    location = Column(String(255), nullable=True)
    city = Column(String(100))
    language = Column(String(50))
    target_audience = Column(String(255))
    organizer = Column(String(150))
    contact = Column(String(150))
    capacity_max = Column(Integer)
        # Informations de paiement
    is_paid = Column(Boolean, default=False, nullable=False)
    price = Column(Numeric(10, 2), nullable=True)
    payment_method = Column(String(50), nullable=True)
    payment_beneficiary = Column(String(255), nullable=True)
    payment_bank = Column(String(255), nullable=True)
    payment_rib = Column(String(100), nullable=True)
    payment_swift = Column(String(50), nullable=True)
    payment_due_date = Column(Date, nullable=True)
    payment_instructions = Column(Text, nullable=True)
    registration_fields = Column(JSON, nullable=True)
    status = Column(Enum(ActivityStatus), default=ActivityStatus.DRAFT)
    administrator_id = Column(Integer, ForeignKey("administrators.id"), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    public_token = Column(
        String(64), unique=True, index=True, nullable=False, default=generate_public_token
    )

    administrator = relationship("Administrator", back_populates="activities")
    registrations = relationship("Registration", back_populates="activity", cascade="all, delete-orphan")
    speakers = relationship("Speaker", back_populates="activity", cascade="all, delete-orphan", order_by="Speaker.display_order")       # ← ajouté
    program_items = relationship("ProgramItem", back_populates="activity", cascade="all, delete-orphan", order_by="ProgramItem.display_order")  # ← ajouté

    __mapper_args__ = {
        "polymorphic_identity": "activity",
        "polymorphic_on": type,
    }