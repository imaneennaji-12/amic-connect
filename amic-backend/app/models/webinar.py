from sqlalchemy import Column, Integer, ForeignKey, String
from app.models.activity import Activity


class Webinar(Activity):
    __tablename__ = "webinars"

    id = Column(Integer, ForeignKey("activities.id"), primary_key=True)
    platform = Column(String(50))
    meeting_url = Column(String(255))
    meeting_password = Column(String(100))

    __mapper_args__ = {
        "polymorphic_identity": "webinar",
    }