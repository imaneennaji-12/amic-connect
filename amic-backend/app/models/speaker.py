from sqlalchemy import Column, Integer, String, Text, ForeignKey
from sqlalchemy.orm import relationship
from app.database.database import Base


class Speaker(Base):
    __tablename__ = "speakers"

    id = Column(Integer, primary_key=True, index=True)
    activity_id = Column(Integer, ForeignKey("activities.id", ondelete="CASCADE"), nullable=False)
    full_name = Column(String(150), nullable=False)
    title = Column(String(150))          # ex. "Directeur Général"
    organization = Column(String(150))   # ex. "AMIC", "BMCE Capital"
    bio = Column(Text)
    photo = Column(String(255))
    display_order = Column(Integer, default=0)

    activity = relationship("Activity", back_populates="speakers")