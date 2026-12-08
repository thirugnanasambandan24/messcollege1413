from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "College Hostel Mess Food Booking & Verification System"
    APP_ENV: str = "development"
    DEBUG: bool = True

    DATABASE_URL: str = "sqlite:///./mess_booking.db"

    JWT_SECRET_KEY: str = "dev-college-mess-jwt-secret-key-9f4e2a1b8c7d6e5f4a3b2c1d0e9f8a7b"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 480

    QR_SIGNING_SECRET: str = "dev-college-mess-qr-secret-key-1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d"

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000"

    LOGIN_RATE_LIMIT_PER_MINUTE: int = 30
    VERIFICATION_RATE_LIMIT_PER_MINUTE: int = 120

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
