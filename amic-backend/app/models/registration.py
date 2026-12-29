from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, JSON, UniqueConstraint
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database.database import Base


class Registration(Base):
    __tablename__ = "registrations"
    __table_args__ = (
        UniqueConstraint(
            "participant_id",
            "activity_id",
            name="uq_registrations_participant_activity",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    participant_id = Column(Integer, ForeignKey("participants.id"), nullable=False)
    activity_id = Column(Integer, ForeignKey("activities.id"), nullable=False)
    status = Column(String(20), default="pending")  # pending | confirmed | cancelled
    payment_status = Column(String(20), default="pending", nullable=False)
    presence = Column(Boolean, nullable=True)

    # Réponses aux champs personnalisés définis pour cet événement précis.
    # Ex: {"regime_alimentaire": "Végétarien"}
    custom_answers = Column(JSON, nullable=True)

    registered_at = Column(DateTime(timezone=True), server_default=func.now())
    confirmed_at = Column(DateTime(timezone=True), nullable=True)

    participant = relationship("Participant", back_populates="registrations")
    activity = relationship("Activity", back_populates="registrations")
