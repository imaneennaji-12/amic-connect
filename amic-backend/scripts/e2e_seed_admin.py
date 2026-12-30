import os
import sys

from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker


database_url = os.environ.get("DATABASE_URL", "")
if not database_url.startswith("postgresql"):
    raise SystemExit("Refus: DATABASE_URL doit viser PostgreSQL.")

engine = create_engine(database_url)
with engine.connect() as connection:
    actual_database = connection.execute(text("SELECT current_database()")).scalar_one()

if actual_database != "amic_e2e":
    engine.dispose()
    raise SystemExit(
        f"Refus: la base active est {actual_database!r}; seule amic_e2e est autorisée."
    )

sys.path.insert(0, "/app")
from app.core.security import hash_password  # noqa: E402
from app.models.administrator import Administrator  # noqa: E402

Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)
with Session() as session:
    email = "e2e-admin@example.org"
    administrator = session.query(Administrator).filter_by(email=email).one_or_none()
    if administrator is None:
        administrator = Administrator(email=email)
        session.add(administrator)

    administrator.first_name = "E2E"
    administrator.last_name = "Admin"
    administrator.password_hash = hash_password("E2E-local-only-password-2027")
    administrator.role = "admin"
    administrator.is_active = True
    session.commit()

print("Compte admin E2E prêt sur amic_e2e.")
engine.dispose()
