"""Settings read from the environment and backend/.env."""

from __future__ import annotations

from pathlib import Path

import pytest

from app.config.settings import BACKEND_ROOT, load_settings

REPO_ROOT = BACKEND_ROOT.parent


@pytest.fixture(autouse=True)
def ignore_local_env_file(monkeypatch: pytest.MonkeyPatch) -> None:
    """Keep the developer's own backend/.env out of these tests."""
    monkeypatch.setattr("app.config.settings.load_env_file", lambda path: None)


def test_relative_paths_resolve_from_the_repo_root(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # npm start runs the API inside backend/, while .env.example writes paths from the repo root.
    monkeypatch.chdir(BACKEND_ROOT)
    monkeypatch.setenv("CLAIMDESK_DATA_DIR", "backend/data")
    monkeypatch.setenv("CLAIMDESK_DATABASE_PATH", "backend/var/claimdesk.sqlite3")

    settings = load_settings()

    assert settings.data_dir == REPO_ROOT / "backend" / "data"
    assert settings.database_path == REPO_ROOT / "backend" / "var" / "claimdesk.sqlite3"
    assert (settings.data_dir / "seed_claims.json").is_file()


def test_absolute_paths_are_kept(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setenv("CLAIMDESK_DATA_DIR", str(tmp_path))

    assert load_settings().data_dir == tmp_path


def test_paths_default_to_the_backend_folder(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("CLAIMDESK_DATA_DIR", raising=False)

    assert load_settings().data_dir == BACKEND_ROOT / "data"


LLM_KEY_NAMES = ("CLAIMDESK_LLM_API_KEY", "GOOGLE_API_KEY", "GEMINI_API_KEY")


@pytest.fixture
def no_llm_keys(monkeypatch: pytest.MonkeyPatch) -> pytest.MonkeyPatch:
    for name in LLM_KEY_NAMES:
        monkeypatch.delenv(name, raising=False)
    return monkeypatch


def test_agents_are_off_without_a_key(no_llm_keys: pytest.MonkeyPatch) -> None:
    assert load_settings().llm_api_key is None


def test_reads_the_key_names_google_documents(no_llm_keys: pytest.MonkeyPatch) -> None:
    no_llm_keys.setenv("GEMINI_API_KEY", "gemini-key")
    assert load_settings().llm_api_key == "gemini-key"

    no_llm_keys.setenv("GOOGLE_API_KEY", "google-key")
    assert load_settings().llm_api_key == "google-key"


def test_our_own_key_name_wins(no_llm_keys: pytest.MonkeyPatch) -> None:
    no_llm_keys.setenv("GOOGLE_API_KEY", "google-key")
    no_llm_keys.setenv("CLAIMDESK_LLM_API_KEY", "our-key")

    assert load_settings().llm_api_key == "our-key"


def test_a_blank_key_counts_as_no_key(no_llm_keys: pytest.MonkeyPatch) -> None:
    no_llm_keys.setenv("CLAIMDESK_LLM_API_KEY", "  ")
    no_llm_keys.setenv("GEMINI_API_KEY", "gemini-key")

    assert load_settings().llm_api_key == "gemini-key"
