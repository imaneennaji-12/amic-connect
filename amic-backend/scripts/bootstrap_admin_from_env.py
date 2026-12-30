"""Create the first admin from temporary deployment environment variables.

The password is supplied only through the environment, hashed before storage,
and never logged. Remove the INITIAL_ADMIN_* variables after the first boot.
"""

import os
import sys

from app.core.security import hash_password
from app.database.database import SessionLocal
from app.models.administrator import Administrator


ENV_KEYS = (
    "INITIAL_ADMIN_EMAIL",
    "INITIAL_ADMIN_FIRST_NAME",
    "INITIAL_ADMIN_LAST_NAME",
    "INITIAL_ADMIN_PASSWORD",
)


def main() -> int:
    values = {key: os.getenv(key, "").strip() for key in ENV_KEYS}
    if not any(values.values()):
        print("Création initiale admin ignorée: variables absentes.")
        return 0
    if not all(values.values()):
        print("Échec: les quatre variables INITIAL_ADMIN_* sont requises ensemble.", file=sys.stderr)
        return 1

    email = values["INITIAL_ADMIN_EMAIL"].lower()
    password = os.environ["INITIAL_ADMIN_PASSWORD"]
    if len(password) < 12:
        print("Échec: le mot de passe initial doit contenir au moins 12 caractères.", file=sys.stderr)
        return 1

    db = SessionLocal()
    try:
        existing = db.query(Administrator).filter(Administrator.email == email).first()
        if existing:
            print("Création initiale admin ignorée: cet administrateur existe déjà.")
            return 0

        admin = Administrator(
            first_name=values["INITIAL_ADMIN_FIRST_NAME"],
            last_name=values["INITIAL_ADMIN_LAST_NAME"],
            email=email,
            password_hash=hash_password(password),
            role="admin",
            is_active=True,
        )
        db.add(admin)
        db.commit()
        print("Administrateur initial créé; retirez maintenant les variables INITIAL_ADMIN_*.")
        return 0
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
