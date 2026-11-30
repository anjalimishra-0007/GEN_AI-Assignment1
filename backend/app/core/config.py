from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "LUMINA Study Studio"
    ENVIRONMENT: str = "development"
    SECRET_KEY: str = "lumina-dev-secret-change-in-production"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080

    DATABASE_URL: str = "sqlite+aiosqlite:///./data/lumina.db"

    QDRANT_MODE: str = "local"  # "local" | "remote" | "memory"
    QDRANT_LOCAL_PATH: str = "./data/qdrant_local"
    QDRANT_URL: str = "http://localhost:6333"
    QDRANT_API_KEY: str = ""
    QDRANT_COLLECTION: str = "lumina_study_chunks"

    LLM_PROVIDER: str = "gemini"  # "gemini" | "openai" | "ollama"
    LLM_MODEL: str = "gemini-2.5-flash"
    GEMINI_API_KEY: str = ""
    OPENAI_API_KEY: str = ""
    OLLAMA_BASE_URL: str = "http://localhost:11434"

    EMBEDDING_PROVIDER: str = "local"  # "local" | "gemini" | "openai"
    EMBEDDING_MODEL: str = "gemini-embedding-001"
    EMBEDDING_DIMENSION: int = 384

    CHUNK_SIZE_TOKENS: int = 420
    CHUNK_OVERLAP_TOKENS: int = 64
    RETRIEVAL_TOP_K: int = 10
    FINAL_TOP_K: int = 5
    HYBRID_ALPHA: float = 0.65

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
