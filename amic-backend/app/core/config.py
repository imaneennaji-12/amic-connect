import os


class Settings:
    SECRET_KEY: str = os.getenv("SECRET_KEY", "")
    PUBLIC_APP_URL: str = os.getenv("PUBLIC_APP_URL", "").strip().rstrip("/")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))
    COOKIE_SECURE: bool = os.getenv("COOKIE_SECURE", "false").strip().lower() in {
        "1",
        "true",
        "yes",
        "on",
    }
    CORS_ORIGINS: tuple[str, ...] = tuple(
        origin.strip()
        for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
        if origin.strip()
    )

    def is_allowed_origin(self, origin: str | None, host: str | None, forwarded_proto: str | None) -> bool:
        if not origin:
            return False
        if origin in self.CORS_ORIGINS:
            return True
        if self.PUBLIC_APP_URL and origin == self.PUBLIC_APP_URL:
            return True

        # Les appels same-origin n'ont pas besoin de CORS. On valide aussi
        # l'Origin du WebSocket sans imposer de domaine Render connu au build.
        if not host:
            return False
        scheme = (forwarded_proto or "http").split(",", 1)[0].strip().lower()
        return origin == f"{scheme}://{host}"

    def __init__(self) -> None:
        if not self.SECRET_KEY:
            raise RuntimeError(
                "SECRET_KEY n'est pas définie dans le .env. "
                "Génère-en une avec: python -c \"import secrets; print(secrets.token_hex(32))\""
            )


settings = Settings()
