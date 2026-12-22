"""Application settings, read from environment variables in one place."""

from __future__ import annotations

import os
import secrets
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = BACKEND_ROOT.parent
TRUE_VALUES = {"1", "true", "yes", "on"}
DEFAULT_SLA_INTERVAL_SECONDS = 15 * 60
DEFAULT_MAX_PHOTO_BYTES = 5 * 1024 * 1024
DEFAULT_SESSION_TTL_SECONDS = 2 * 60 * 60
# One ops shift, so staff sign in once a day rather than every two hours.
DEFAULT_STAFF_SESSION_TTL_SECONDS = 8 * 60 * 60
# Groq's OpenAI-compatible endpoint. Any OpenAI-compatible gateway works the same way.
DEFAULT_LLM_BASE_URL = "https://api.groq.com/openai/v1"
# The model Groq's own tool-calling examples use; it also takes reasoning_effort.
DEFAULT_LLM_MODEL = "openai/gpt-oss-120b"
# Groq's documented vision model: it reads photos and answers in JSON.
DEFAULT_LLM_VISION_MODEL = "qwen/qwen3.8-27b"
DEFAULT_LLM_TIMEOUT_SECONDS = 60
# Less thinking per call keeps a multi-step agent turn responsive; empty sends none.
DEFAULT_LLM_REASONING_EFFORT = "low"


@dataclass(frozen=True)
class Settings:
    """Runtime configuration for the API.

    Attributes:
        database_path: SQLite file. Created and seeded on first start.
        data_dir: folder holding policies.json, garages.json and seed_claims.json.
        demo_mode: enables reset and on-demand SLA runs.
        session_secret: signs customer and staff session cookies.
        session_ttl_seconds: how long a customer stays signed in.
        staff_session_ttl_seconds: how long a staff member stays signed in.
        admin_email: first administrator to create outside demo mode, or None.
        admin_password: that administrator's password, or None.
        sla_interval_seconds: how often the scheduled SLA job runs; 0 disables it.
        max_photo_bytes: per-file upload limit.
        cors_origins: browser origins allowed to call the API directly.
        llm_api_key: key for the AI agents; None turns both agents off.
        llm_base_url: an OpenAI-compatible chat completions base URL.
        llm_model: the model name sent to that endpoint.
        llm_vision_model: the model that reads photos of quotes, or None to turn that off.
        llm_timeout_seconds: how long one model call may take.
        llm_reasoning_effort: OpenAI-style reasoning_effort sent with each call, or None.
    """

    database_path: Path
    data_dir: Path
    demo_mode: bool
    session_secret: str
    session_ttl_seconds: int
    sla_interval_seconds: int
    max_photo_bytes: int
    cors_origins: tuple[str, ...]
    llm_api_key: str | None = None
    llm_base_url: str = DEFAULT_LLM_BASE_URL
    llm_model: str = DEFAULT_LLM_MODEL
    llm_vision_model: str | None = None
    llm_timeout_seconds: int = DEFAULT_LLM_TIMEOUT_SECONDS
    llm_reasoning_effort: str | None = DEFAULT_LLM_REASONING_EFFORT
    staff_session_ttl_seconds: int = DEFAULT_STAFF_SESSION_TTL_SECONDS
    admin_email: str | None = None
    admin_password: str | None = None

    @property
    def can_read_quotes(self) -> bool:
        """Whether a model that can read photos is configured."""
        return bool(self.llm_api_key and self.llm_vision_model)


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


def load_env_file(path: Path) -> None:
    """Read ``KEY=VALUE`` lines from ``path`` into the environment if the file exists.

    Variables already set in the environment win, so a shell export overrides the file.
    When the file sets a name twice, the last line wins, as in other .env tools: a
    copied .env.example often keeps an empty key line above the real one.
    Blank lines and lines starting with ``#`` are skipped.
    """
    if not path.is_file():
        return
    values: dict[str, str] = {}
    # utf-8-sig drops the byte-order mark Windows Notepad can add.
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        name, value = stripped.split("=", 1)
        values[name.strip()] = value.strip().strip('"').strip("'")
    for name, value in values.items():
        os.environ.setdefault(name, value)


def load_settings() -> Settings:
    """Build settings from the environment, with safe local defaults.

    ``backend/.env`` is read first, so secrets such as the LLM key can live there.
    """
    load_env_file(BACKEND_ROOT / ".env")
    origins = os.environ.get(
        "CLAIMDESK_CORS_ORIGINS", "http://localhost:3000,http://localhost:3001"
    )
    return Settings(
        database_path=_read_path(
            "CLAIMDESK_DATABASE_PATH", BACKEND_ROOT / "var" / "claimdesk.sqlite3"
        ),
        data_dir=_read_path("CLAIMDESK_DATA_DIR", BACKEND_ROOT / "data"),
        demo_mode=_read_bool("CLAIMDESK_DEMO_MODE", default=True),
        # A per-process secret is fine for a local demo: sessions end on restart.
        session_secret=os.environ.get("CLAIMDESK_SESSION_SECRET") or secrets.token_urlsafe(32),
        session_ttl_seconds=_read_int("CLAIMDESK_SESSION_TTL_SECONDS", DEFAULT_SESSION_TTL_SECONDS),
        sla_interval_seconds=_read_int(
            "CLAIMDESK_SLA_INTERVAL_SECONDS", DEFAULT_SLA_INTERVAL_SECONDS
        ),
        max_photo_bytes=_read_int("CLAIMDESK_MAX_PHOTO_BYTES", DEFAULT_MAX_PHOTO_BYTES),
        cors_origins=tuple(origin.strip() for origin in origins.split(",") if origin.strip()),
        llm_api_key=_read_llm_api_key(),
        llm_base_url=os.environ.get("CLAIMDESK_LLM_BASE_URL") or DEFAULT_LLM_BASE_URL,
        llm_model=os.environ.get("CLAIMDESK_LLM_MODEL") or DEFAULT_LLM_MODEL,
        llm_vision_model=_read_llm_vision_model(),
        llm_timeout_seconds=_read_int("CLAIMDESK_LLM_TIMEOUT_SECONDS", DEFAULT_LLM_TIMEOUT_SECONDS),
        llm_reasoning_effort=os.environ.get(
            "CLAIMDESK_LLM_REASONING_EFFORT", DEFAULT_LLM_REASONING_EFFORT
        ).strip()
        or None,
        staff_session_ttl_seconds=_read_int(
            "CLAIMDESK_STAFF_SESSION_TTL_SECONDS", DEFAULT_STAFF_SESSION_TTL_SECONDS
        ),
        admin_email=os.environ.get("CLAIMDESK_ADMIN_EMAIL", "").strip() or None,
        admin_password=os.environ.get("CLAIMDESK_ADMIN_PASSWORD") or None,
    )


def _read_llm_api_key() -> str | None:
    """The LLM key: ours first, then GROQ_API_KEY, the name Groq's own tools read."""
    for name in ("CLAIMDESK_LLM_API_KEY", "GROQ_API_KEY"):
        value = os.environ.get(name, "").strip()
        if value:
            return value
    return None


def _read_llm_vision_model() -> str | None:
    """The model that reads photos. An empty value turns photo reading off.

    The default exists only on Groq, so another endpoint has to name its own model.
    """
    named = os.environ.get("CLAIMDESK_LLM_VISION_MODEL")
    if named is not None:
        return named.strip() or None
    base_url = os.environ.get("CLAIMDESK_LLM_BASE_URL") or DEFAULT_LLM_BASE_URL
    is_groq = base_url.rstrip("/") == DEFAULT_LLM_BASE_URL
    return DEFAULT_LLM_VISION_MODEL if is_groq else None


def _read_path(name: str, default: Path) -> Path:
    """A path from the environment; a relative one is taken from the repo root.

    The API may start from the repo root or from backend/, so a relative path must
    not depend on the working directory. .env.example writes paths like backend/data.
    """
    raw = os.environ.get(name)
    if not raw:
        return default
    path = Path(raw)
    return path if path.is_absolute() else REPO_ROOT / path


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Settings for this process, loaded once."""
    return load_settings()
