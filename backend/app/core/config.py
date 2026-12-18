from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "CHESSIQ"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    DATABASE_URL: str = "sqlite:///./chessiq.db"

    STOCKFISH_PATH: str = "../stockfish/stockfish-windows-x86-64-avx2.exe"

    MAX_CONCURRENT_ENGINES: int = 2
    ENGINE_THREADS: int = 1
    ENGINE_HASH_MB: int = 64
    ENGINE_TIME_PER_MOVE: float = 0.12
    ENGINE_DEPTH_LIMIT: int = 14
    MAX_GAME_PLIES: int = 300
    MAX_PGN_BYTES: int = 2 * 1024 * 1024

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def resolved_stockfish_path(self) -> str:
        raw = Path(self.STOCKFISH_PATH)
        if raw.is_absolute() or raw.exists():
            return str(raw)
        # Resolve relative to backend/ directory
        backend_dir = Path(__file__).resolve().parents[2]
        candidate = (backend_dir / raw).resolve()
        return str(candidate)


@lru_cache
def get_settings() -> Settings:
    return Settings()
