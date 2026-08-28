from sqlalchemy import Column, Integer, ForeignKey, Boolean, Numeric
from app.models.activity import Activity


class Event(Activity):
    __tablename__ = "events"

    id = Column(Integer, ForeignKey("activities.id"), primary_key=True)
    is_paid = Column(Boolean, default=False)
    price = Column(Numeric(10, 2), nullable=True)

    __mapper_args__ = {
        "polymorphic_identity": "event",
    }