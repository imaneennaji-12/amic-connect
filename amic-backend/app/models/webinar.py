from sqlalchemy import Column, Integer, ForeignKey, String, Text, JSON

from app.models.activity import Activity


class Webinar(Activity):
    __tablename__ = "webinars"

    id = Column(
        Integer,
        ForeignKey("activities.id"),
        primary_key=True,
    )

    # =========================================================
    # Informations spécifiques au webinaire
    # =========================================================

    platform = Column(
        String(50),
        nullable=True,
    )

    meeting_url = Column(
        String(500),
        nullable=True,
    )

    meeting_password = Column(
        String(100),
        nullable=True,
    )

    # =========================================================
    # Contenu du webinaire
    # =========================================================

    agenda = Column(
        JSON,
        nullable=True,
    )

    key_topics = Column(
        JSON,
        nullable=True,
    )

    objectives = Column(
        JSON,
        nullable=True,
    )

    # =========================================================
    # Instructions d'accès
    # =========================================================

    access_instructions = Column(
        Text,
        nullable=True,
    )

    __mapper_args__ = {
        "polymorphic_identity": "webinar",
    }

    @property
    def registrations_count(self) -> int:
        return len(self.registrations)