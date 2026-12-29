from fastapi import APIRouter, Depends, HTTPException, status, Response,Request
from sqlalchemy.orm import Session
from app.core.limiter import limiter
from app.core.config import settings
from app.database.database import get_db
from app.models.administrator import Administrator
from app.schemas.auth import LoginRequest, AdminOut
from app.core.security import verify_password, create_access_token
from app.api.deps import get_current_admin

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=AdminOut)
@limiter.limit("5/minute")
def login(request: Request,payload: LoginRequest, response: Response, db: Session = Depends(get_db)):
    admin = db.query(Administrator).filter(Administrator.email == payload.email.lower()).first()
    invalid_credentials = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Email ou mot de passe incorrect",
    )

    if admin is None:
        raise invalid_credentials

    if not verify_password(payload.password, admin.password_hash):
        raise invalid_credentials

    if not admin.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Ce compte a été désactivé",
        )

    token = create_access_token(data={"sub": str(admin.id), "role": admin.role})

    response.set_cookie(
        key="amic_token",
        value=token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",     # "lax" en dev, on passera à "strict" en prod
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )

    return admin


@router.get("/me", response_model=AdminOut)
def me(current_admin: Administrator = Depends(get_current_admin)):
    return current_admin


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(
        "amic_token",
        path="/",
        secure=settings.COOKIE_SECURE,
        httponly=True,
        samesite="lax",
    )
    return {"message": "Déconnecté"}
