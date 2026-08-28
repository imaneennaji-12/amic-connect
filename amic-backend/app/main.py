from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from app.database.database import test_database_connection
from app.api.auth import router as auth_router
from app.core.limiter import limiter

app = FastAPI(
    title="AMIC Platform API",
    version="1.0.0",
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# En dev, autorise le frontend Vite. En prod, remplace "*" par le vrai domaine.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)


@app.get("/")
def root():
    return {"message": "Bienvenue sur l'API AMIC"}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/health/database")
def database_health():
    result = test_database_connection()
    return {"database": "ok", "test": result}
