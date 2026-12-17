from sqlalchemy import Column, Integer, ForeignKey
from app.models.activity import Activity


class Event(Activity):
    __tablename__ = "events"

    id = Column(Integer, ForeignKey("activities.id"), primary_key=True)

    __mapper_args__ = {
        "polymorphic_identity": "event",
    }

    @property
    def registrations_count(self) -> int:
        return len(self.registrations)