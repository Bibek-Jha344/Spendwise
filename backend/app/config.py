from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "SpendWise API"
    environment: str = "development"
    secret_key: str = "local-development-only-change-this-secret"
    database_url: str | None = None
    db_host: str = "localhost"
    db_name: str = "spendwise"
    db_user: str = "spendwise"
    db_password: str = "spendwise"
    cors_origins: list[str] = ["http://localhost:5173"]
    access_token_minutes: int = 15
    refresh_token_days: int = 7
    cookie_secure: bool = False
    cookie_samesite: Literal["strict", "lax", "none"] = "strict"


settings = Settings()

if settings.environment == "production" and settings.secret_key == "local-development-only-change-this-secret":
    raise RuntimeError("SECRET_KEY must be configured in production")
