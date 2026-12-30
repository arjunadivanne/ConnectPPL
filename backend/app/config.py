from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = ""
    jwt_secret: str = "chatjo-dev-secret-change-me-in-production-9f8a7b6c5d4e"
    jwt_expire_hours: int = 168
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_configured(self) -> bool:
        return bool(
            self.database_url
            and "[YOUR-DATABASE-PASSWORD]" not in self.database_url
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
