"""
Script pour créer un administrateur en base avec un mot de passe correctement haché.

Usage (depuis le conteneur backend) :
    docker exec -it amic-backend python -m scripts.create_admin

Ne JAMAIS créer d'admin via une route API publique sans protection :
ce script est volontairement un outil en ligne de commande, exécuté manuellement.
"""

import getpass

from app.database.database import SessionLocal
from app.models.administrator import Administrator
from app.core.security import hash_password


def create_admin():
    db = SessionLocal()
    try:
        print("=== Création d'un administrateur AMIC ===")
        first_name = input("Prénom : ").strip()
        last_name = input("Nom : ").strip()
        email = input("Email : ").strip().lower()

        existing = db.query(Administrator).filter(Administrator.email == email).first()
        if existing:
            print(f"Un administrateur avec l'email {email} existe déjà.")
            return

        password = getpass.getpass("Mot de passe : ")
        confirm = getpass.getpass("Confirmer le mot de passe : ")

        if password != confirm:
            print("Les mots de passe ne correspondent pas.")
            return

        if len(password) < 8:
            print("Le mot de passe doit contenir au moins 8 caractères.")
            return

        admin = Administrator(
            first_name=first_name,
            last_name=last_name,
            email=email,
            password_hash=hash_password(password),
            role="admin",
            is_active=True,
        )
        db.add(admin)
        db.commit()
        print(f"Administrateur {email} créé avec succès.")
    finally:
        db.close()


if __name__ == "__main__":
    create_admin()
