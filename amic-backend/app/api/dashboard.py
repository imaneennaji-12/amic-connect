from datetime import datetime

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.database.database import get_db
from app.models.administrator import Administrator
from app.models.activity import Activity, ActivityStatus
from app.models.registration import Registration

router = APIRouter(
    prefix="/api/dashboard",
    tags=["dashboard"],
)


@router.get("")
def get_dashboard(
    db: Session = Depends(get_db),
    current_admin: Administrator = Depends(get_current_admin),
):
    now = datetime.now()

    # =========================================================
    # ACTIVITÉS
    # =========================================================

    total_activities = (
        db.query(func.count(Activity.id))
        .scalar()
        or 0
    )

    events_count = (
        db.query(func.count(Activity.id))
        .filter(Activity.type == "event")
        .scalar()
        or 0
    )

    trainings_count = (
        db.query(func.count(Activity.id))
        .filter(Activity.type == "training")
        .scalar()
        or 0
    )

    webinars_count = (
        db.query(func.count(Activity.id))
        .filter(Activity.type == "webinar")
        .scalar()
        or 0
    )

    published_count = (
        db.query(func.count(Activity.id))
        .filter(Activity.status == ActivityStatus.PUBLISHED)
        .scalar()
        or 0
    )

    completed_count = (
        db.query(func.count(Activity.id))
        .filter(Activity.status == ActivityStatus.COMPLETED)
        .scalar()
        or 0
    )

    draft_count = (
        db.query(func.count(Activity.id))
        .filter(Activity.status == ActivityStatus.DRAFT)
        .scalar()
        or 0
    )

    # =========================================================
    # INSCRIPTIONS
    # Seuls "pending" et "confirmed" existent réellement dans le
    # flux applicatif (voir RegistrationUpdate) — pas de "cancelled".
    # =========================================================

    total_registrations = (
        db.query(func.count(Registration.id))
        .scalar()
        or 0
    )

    confirmed_registrations = (
        db.query(func.count(Registration.id))
        .filter(Registration.status == "confirmed")
        .scalar()
        or 0
    )

    pending_registrations = (
        db.query(func.count(Registration.id))
        .filter(Registration.status == "pending")
        .scalar()
        or 0
    )

    # =========================================================
    # PAIEMENTS
    # Uniquement pertinent pour events payants + trainings
    # (toujours payantes). Reflète payment_status, réellement
    # modifiable via l'interface.
    # =========================================================

    paid_registrations = (
        db.query(func.count(Registration.id))
        .filter(Registration.payment_status == "paid")
        .scalar()
        or 0
    )

    pending_payment_registrations = (
        db.query(func.count(Registration.id))
        .join(Activity, Registration.activity_id == Activity.id)
        .filter(
            Activity.is_paid.is_(True),
            Registration.payment_status == "pending",
        )
        .scalar()
        or 0
    )

    # =========================================================
    # TAUX DE CONFIRMATION
    # =========================================================

    if total_registrations > 0:
        confirmation_rate = round(
            (confirmed_registrations / total_registrations) * 100,
            1,
        )
    else:
        confirmation_rate = 0

    # =========================================================
    # PROCHAINES ACTIVITÉS
    # =========================================================

    upcoming = (
        db.query(Activity)
        .filter(
            Activity.start_datetime >= now,
            Activity.status == ActivityStatus.PUBLISHED,
        )
        .order_by(Activity.start_datetime.asc())
        .limit(5)
        .all()
    )

    upcoming_activities = []

    for activity in upcoming:
        registrations_count = (
            db.query(func.count(Registration.id))
            .filter(Registration.activity_id == activity.id)
            .scalar()
            or 0
        )

        upcoming_activities.append(
            {
                "id": activity.id,
                "title": activity.title,
                "type": activity.type,
                "start_datetime": activity.start_datetime,
                "location": activity.location,
                "registrations_count": registrations_count,
                "status": activity.status.value
                if hasattr(activity.status, "value")
                else activity.status,
            }
        )

    # =========================================================
    # ACTIONS À TRAITER
    # Brouillons en attente de publication.
    # =========================================================

    action_activities = (
        db.query(Activity)
        .filter(Activity.status == ActivityStatus.DRAFT)
        .order_by(Activity.start_datetime.asc())
        .limit(5)
        .all()
    )

    actions = []

    for activity in action_activities:
        actions.append(
            {
                "id": activity.id,
                "title": activity.title,
                "type": activity.type,
                "status": "draft",
            }
        )

    return {
        "stats": {
            "total_activities": total_activities,
            "events": events_count,
            "trainings": trainings_count,
            "webinars": webinars_count,

            "total_registrations": total_registrations,
            "confirmed_registrations": confirmed_registrations,
            "pending_registrations": pending_registrations,
            "confirmation_rate": confirmation_rate,

            "paid_registrations": paid_registrations,
            "pending_payment_registrations": pending_payment_registrations,

            "published_activities": published_count,
            "completed_activities": completed_count,
            "draft_activities": draft_count,
            "required_actions": draft_count,
        },
        "upcoming_activities": upcoming_activities,
        "actions": actions,
    }
