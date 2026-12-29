from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activity import Activity


def lock_activity_for_registration(db: Session, activity_id: int) -> None:
    """Serialize capacity and duplicate checks for one activity on PostgreSQL."""
    db.execute(
        select(Activity.id)
        .where(Activity.id == activity_id)
        .with_for_update()
    ).scalar_one()
