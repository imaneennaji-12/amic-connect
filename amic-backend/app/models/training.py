from sqlalchemy import Column, Integer, ForeignKey, Text
from app.models.activity import Activity


class Training(Activity):
    __tablename__ = "trainings"

    id = Column(Integer, ForeignKey("activities.id"), primary_key=True)

    program_description = Column(Text, nullable=True)

    __mapper_args__ = {
        "polymorphic_identity": "training",
    }

    @property
    def registrations_count(self) -> int:
        return len(self.registrations)