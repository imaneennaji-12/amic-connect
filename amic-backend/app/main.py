import logging
import os
from pathlib import Path

from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from app.database.database import test_database_connection
from app.api.auth import router as auth_router
from app.core.limiter import limiter
from app.api.events import router as events_router
from fastapi.staticfiles import StaticFiles
from app.api import registrations, event_sheet
from app.services.brevo_service import send_email
from app.api.dashboard import router as dashboard_router
from app.api.trainings import router as trainings_router
from app.api import webinars
from app.api import webinar_sheet
from app.api import  training_sheet
from app.services.notification_service import notification_manager
from fastapi import WebSocket, WebSocketDisconnect
from app.core.security import decode_access_token
from app.models.administrator import Administrator
from app.database.database import get_db
from app.api.deps import get_current_admin
from app.core.config import settings
from sqlalchemy.orm import Session


app = FastAPI(
    title="AMIC Platform API",
    version="1.0.0",
)

APP_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = APP_DIR / "static"
UPLOADS_DIR = Path(os.getenv("UPLOADS_DIR", str(APP_DIR / "uploads"))).resolve()
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

logger = logging.getLogger(__name__)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.CORS_ORIGINS),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=UPLOADS_DIR), name="uploads")
if (STATIC_DIR / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=STATIC_DIR / "assets"), name="assets")

app.include_router(registrations.router)
app.include_router(event_sheet.router)
app.include_router(auth_router)
app.include_router(events_router)
app.include_router(trainings_router)
app.include_router(dashboard_router)
app.include_router(webinars.router)
app.include_router(training_sheet.router)
app.include_router(webinar_sheet.router)

@app.get("/")
def root():
    if (STATIC_DIR / "index.html").is_file():
        from fastapi.responses import FileResponse

        return FileResponse(STATIC_DIR / "index.html")
    return {"message": "Bienvenue sur l'API AMIC"}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/health/database")
def database_health():
    result = test_database_connection()
    return {"database": "ok", "test": result}


# TEST BREVO
@app.post("/api/test-brevo")
def test_brevo(current_admin: Administrator = Depends(get_current_admin)):
    try:
        brevo_response = send_email(
            current_admin.email,
            f"{current_admin.first_name} {current_admin.last_name}".strip(),
            "Test email AMIC avec Brevo",
            """
            <html>
                <body>
                    <h2>Test Brevo - AMIC</h2>
                    <p>Brevo a accepté la demande d'envoi de test.</p>
                    <p>Plateforme AMIC</p>
                </body>
            </html>
            """,
        )
    except Exception as exc:
        logger.exception("Échec du test d'envoi Brevo pour l'admin connecté")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Brevo a refusé ou n'a pas pu traiter l'email de test.",
        ) from exc

    return {
        "message": "Brevo a accepté la demande d'envoi de test.",
        "message_id": brevo_response.get("messageId") if isinstance(brevo_response, dict) else None,
    }
@app.websocket("/ws/notifications")
async def websocket_notifications(
    websocket: WebSocket,
    db: Session = Depends(get_db),
):
    origin = websocket.headers.get("origin")
    if not settings.is_allowed_origin(
        origin,
        websocket.headers.get("host"),
        websocket.headers.get("x-forwarded-proto"),
    ):
        await websocket.close(code=1008)
        return

    # Récupérer le cookie d'authentification
    token = websocket.cookies.get("amic_token")

    if not token:
        await websocket.close(code=1008)
        return

    # Vérifier le JWT
    payload = decode_access_token(token)

    if not payload:
        await websocket.close(code=1008)
        return

    admin_id = payload.get("sub")

    try:
        admin_id = int(admin_id)
    except (TypeError, ValueError):
        await websocket.close(code=1008)
        return

    # Vérifier que l'administrateur existe et est actif
    admin = (
        db.query(Administrator)
        .filter(
            Administrator.id == admin_id,
            Administrator.is_active == True,
        )
        .first()
    )

    if not admin:
        await websocket.close(code=1008)
        return

    # Autoriser la connexion
    await notification_manager.connect(websocket)

    try:
        while True:
            await websocket.receive_text()

    except WebSocketDisconnect:
        notification_manager.disconnect(websocket)

    except Exception:
        notification_manager.disconnect(websocket)


@app.get("/{frontend_path:path}", include_in_schema=False)
def frontend_routes(frontend_path: str):
    if not (STATIC_DIR / "index.html").is_file():
        raise HTTPException(status_code=404, detail="Not Found")
    if frontend_path == "api" or frontend_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not Found")
    if frontend_path == "ws" or frontend_path.startswith("ws/"):
        raise HTTPException(status_code=404, detail="Not Found")

    from fastapi.responses import FileResponse

    return FileResponse(STATIC_DIR / "index.html")
