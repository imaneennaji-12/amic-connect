def sqlalchemy_database_url(url: str) -> str:
    """Select the psycopg 3 driver for PostgreSQL URLs supplied by Render."""
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url.removeprefix("postgres://")
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url.removeprefix("postgresql://")
    return url
