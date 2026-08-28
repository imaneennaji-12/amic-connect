from sqlalchemy import Column, Integer, ForeignKey, Numeric, Text, String
from app.models.activity import Activity


class Training(Activity):
    __tablename__ = "trainings"

    id = Column(Integer, ForeignKey("activities.id"), primary_key=True)
    price = Column(Numeric(10, 2), nullable=True)
    objectives = Column(Text)
    prerequisites = Column(Text)
    duration = Column(String(50))
    payment_terms = Column(String(255))

    __mapper_args__ = {
        "polymorphic_identity": "training",
    }