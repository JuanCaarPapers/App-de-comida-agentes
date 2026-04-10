import json
import os

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    agent_api_url: str = "http://api:8000"
    jwt_secret_key: str = "dev-secret-CHANGE-IN-PRODUCTION"
    jwt_algorithm: str = "HS256"
    # Accept a JSON-encoded list or a plain comma-separated string
    cors_origins: list[str] = ["http://localhost:3000"]

    model_config = {"env_file": ".env", "extra": "ignore"}

    @classmethod
    def _parse_origins(cls, v: str) -> list[str]:
        if v.startswith("["):
            return json.loads(v)
        return [o.strip() for o in v.split(",")]


def _load_settings() -> Settings:
    raw = os.getenv("CORS_ORIGINS")
    if raw:
        if raw.startswith("["):
            origins = json.loads(raw)
        else:
            origins = [o.strip() for o in raw.split(",")]
        return Settings(cors_origins=origins)
    return Settings()


settings = _load_settings()
