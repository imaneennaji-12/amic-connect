from fastapi import Request, HTTPException, status, Depends
from sqlalchemy.orm import Session

from app.database.database import get_db
from app.models.administrator import Administrator
from app.core.security import decode_access_token


def get_current_admin(request: Request, db: Session = Depends(get_db)) -> Administrator:
    token = request.cookies.get("amic_token")

    if token is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Non authentifié",
        )

    payload = decode_access_token(token)
    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session invalide",
        )

    admin_id = payload.get("sub")
    if admin_id is None:
       raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session invalide")

    admin = db.query(Administrator).filter(Administrator.id == int(admin_id)).first()
    if admin is None or not admin.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session invalide")

    return admin