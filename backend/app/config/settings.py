"""Application settings, read from environment variables in one place."""

from __future__ import annotations

import os
import secrets
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[2]
TRUE_VALUES = {"1", "true", "yes", "on"}
DEFAULT_SLA_INTERVAL_SECONDS = 15 * 60
DEFAULT_MAX_PHOTO_BYTES = 5 * 1024 * 1024
DEFAULT_SESSION_TTL_SECONDS = 2 * 60 * 60


@dataclass(frozen=True)
class Settings:
    """Runtime configuration for the API.

    Attributes:
        database_path: SQLite file. Created and seeded on first start.
        data_dir: folder holding policies.json, garages.json and seed_claims.json.
        demo_mode: enables reset and on-demand SLA runs.
        session_secret: signs customer session cookies.
        session_ttl_seconds: how long a customer stays signed in.
        sla_interval_seconds: how often the scheduled SLA job runs; 0 disables it.
        max_photo_bytes: per-file upload limit.
        cors_origins: browser origins allowed to call the API directly.
    """

    database_path: Path
    data_dir: Path
    demo_mode: bool
    session_secret: str
    session_ttl_seconds: int
    sla_interval_seconds: int
    max_photo_bytes: int
    cors_origins: tuple[str, ...]


def _read_bool(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    return default if raw is None else raw.strip().lower() in TRUE_VALUES


def _read_int(name: str, default: int) -> int:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return default
    try:
        return int(raw)
    except ValueError as error:
        raise ValueError(f"{name} must be a whole number, got {raw!r}") from error


def load_settings() -> Settings:
    """Build settings from the environment, with safe local defaults."""
    origins = os.environ.get(
        "CLAIMDESK_CORS_ORIGINS", "http://localhost:3000,http://localhost:3001"
    )
    return Settings(
        database_path=Path(
            os.environ.get("CLAIMDESK_DATABASE_PATH", BACKEND_ROOT / "var" / "claimdesk.sqlite3")
        ),
        data_dir=Path(os.environ.get("CLAIMDESK_DATA_DIR", BACKEND_ROOT / "data")),
        demo_mode=_read_bool("CLAIMDESK_DEMO_MODE", default=True),
        # A per-process secret is fine for a local demo: sessions end on restart.
        session_secret=os.environ.get("CLAIMDESK_SESSION_SECRET") or secrets.token_urlsafe(32),
        session_ttl_seconds=_read_int("CLAIMDESK_SESSION_TTL_SECONDS", DEFAULT_SESSION_TTL_SECONDS),
        sla_interval_seconds=_read_int(
            "CLAIMDESK_SLA_INTERVAL_SECONDS", DEFAULT_SLA_INTERVAL_SECONDS
        ),
        max_photo_bytes=_read_int("CLAIMDESK_MAX_PHOTO_BYTES", DEFAULT_MAX_PHOTO_BYTES),
        cors_origins=tuple(origin.strip() for origin in origins.split(",") if origin.strip()),
    )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Settings for this process, loaded once."""
    return load_settings()
