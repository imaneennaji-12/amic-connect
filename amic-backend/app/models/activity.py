from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Enum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import enum
from app.database.database import Base


class ActivityStatus(str, enum.Enum):
    DRAFT = "draft"
    PENDING_VALIDATION = "pending_validation"
    VALIDATED = "validated"
    PUBLISHED = "published"
    COMPLETED = "completed"


class Activity(Base):
    __tablename__ = "activities"

    id = Column(Integer, primary_key=True, index=True)
    type = Column(String(20), nullable=False)  # "event" | "training" | "webinar"
    title = Column(String(255), nullable=False)
    description = Column(Text)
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
    status = Column(Enum(ActivityStatus), default=ActivityStatus.DRAFT)
    administrator_id = Column(Integer, ForeignKey("administrators.id"), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    administrator = relationship("Administrator", back_populates="activities")
    registrations = relationship("Registration", back_populates="activity", cascade="all, delete-orphan")

    __mapper_args__ = {
        "polymorphic_identity": "activity",
        "polymorphic_on": type,
    }