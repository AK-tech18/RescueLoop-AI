import os
from dotenv import load_dotenv

load_dotenv()


class Settings:
    """Application configuration loaded from environment variables."""

    APP_TITLE: str = "RescueLoop AI"
    APP_VERSION: str = "2.0.0"
    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "").strip()
    GROQ_MODEL: str = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b").strip()
    GROQ_FALLBACK_MODEL: str = os.getenv("GROQ_FALLBACK_MODEL", "llama-3.3-70b-versatile").strip()
    GROQ_TIMEOUT_SECONDS: float = float(os.getenv("GROQ_TIMEOUT_SECONDS", "15"))
    CORS_ORIGINS: list[str] = [
        origin.strip().rstrip("/")
        for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
        if origin.strip()
    ]
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./rescueloop.db").strip()
    SESSION_DB_DIR: str = os.getenv("SESSION_DB_DIR", "./sessions").strip()
    OSRM_BASE_URL: str = os.getenv("OSRM_BASE_URL", "https://router.project-osrm.org").strip()
    OSRM_ENABLED: bool = os.getenv("OSRM_ENABLED", "true").lower() in ("1", "true", "yes")
    OSRM_TIMEOUT_SECONDS: float = float(os.getenv("OSRM_TIMEOUT_SECONDS", "2.5"))
    RATE_LIMIT_ENABLED: bool = os.getenv("RATE_LIMIT_ENABLED", "true").lower() in ("1", "true", "yes")
    RATE_LIMIT_AI_PER_MINUTE: int = int(os.getenv("RATE_LIMIT_AI_PER_MINUTE", "20"))
    RATE_LIMIT_WRITE_PER_MINUTE: int = int(os.getenv("RATE_LIMIT_WRITE_PER_MINUTE", "60"))
    GROQ_MAX_CALLS_PER_MINUTE: int = int(os.getenv("GROQ_MAX_CALLS_PER_MINUTE", "30"))
    MAX_REQUEST_BODY_BYTES: int = int(os.getenv("MAX_REQUEST_BODY_BYTES", "65536"))
    ALLOW_SHARED_WRITES: bool = os.getenv("ALLOW_SHARED_WRITES", "true").lower() in ("1", "true", "yes")
    ADMIN_API_KEY: str = os.getenv("ADMIN_API_KEY", "").strip()


settings = Settings()
