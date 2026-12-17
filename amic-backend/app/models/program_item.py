from sqlalchemy import Column, Integer, String, Text, Time, ForeignKey
from sqlalchemy.orm import relationship
from app.database.database import Base


class ProgramItem(Base):
    __tablename__ = "program_items"

    id = Column(Integer, primary_key=True, index=True)
    activity_id = Column(Integer, ForeignKey("activities.id", ondelete="CASCADE"), nullable=False)
    start_time = Column(Time, nullable=True)
    title = Column(String(255), nullable=False)   # ex. "Ouverture et mot de bienvenue"
    description = Column(Text)
    duration = Column(String(50), nullable=True) 
    display_order = Column(Integer, default=0)

    activity = relationship("Activity", back_populates="program_items")