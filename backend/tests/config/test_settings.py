"""Settings read from the environment and backend/.env."""

from __future__ import annotations

import os
from pathlib import Path

import pytest

from app.config.settings import BACKEND_ROOT, load_env_file, load_settings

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


LLM_KEY_NAMES = ("CLAIMDESK_LLM_API_KEY", "GROQ_API_KEY")


@pytest.fixture
def no_llm_keys(monkeypatch: pytest.MonkeyPatch) -> pytest.MonkeyPatch:
    for name in LLM_KEY_NAMES:
        monkeypatch.delenv(name, raising=False)
    return monkeypatch


def test_agents_are_off_without_a_key(no_llm_keys: pytest.MonkeyPatch) -> None:
    assert load_settings().llm_api_key is None


def test_reads_groq_api_key(no_llm_keys: pytest.MonkeyPatch) -> None:
    no_llm_keys.setenv("GROQ_API_KEY", "groq-key")

    assert load_settings().llm_api_key == "groq-key"


def test_our_own_key_name_wins(no_llm_keys: pytest.MonkeyPatch) -> None:
    no_llm_keys.setenv("GROQ_API_KEY", "groq-key")
    no_llm_keys.setenv("CLAIMDESK_LLM_API_KEY", "our-key")

    assert load_settings().llm_api_key == "our-key"


def test_a_blank_key_counts_as_no_key(no_llm_keys: pytest.MonkeyPatch) -> None:
    no_llm_keys.setenv("CLAIMDESK_LLM_API_KEY", "  ")
    no_llm_keys.setenv("GROQ_API_KEY", "groq-key")

    assert load_settings().llm_api_key == "groq-key"


def test_the_last_line_wins_when_a_name_repeats_in_env_file(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    # Copying .env.example leaves an empty key line; people often add the real key below it.
    # Set then delete, so the test's own write is undone afterwards.
    monkeypatch.setenv("CLAIMDESK_TEST_REPEATED", "placeholder")
    monkeypatch.delenv("CLAIMDESK_TEST_REPEATED")
    env_file = tmp_path / ".env"
    env_file.write_text("CLAIMDESK_TEST_REPEATED=\nCLAIMDESK_TEST_REPEATED=real-value\n")

    load_env_file(env_file)

    assert os.environ["CLAIMDESK_TEST_REPEATED"] == "real-value"


def test_an_exported_variable_beats_the_env_file(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setenv("CLAIMDESK_TEST_REPEATED", "exported")
    env_file = tmp_path / ".env"
    env_file.write_text("CLAIMDESK_TEST_REPEATED=from-file\n")

    load_env_file(env_file)

    assert os.environ["CLAIMDESK_TEST_REPEATED"] == "exported"


def test_reasoning_effort_defaults_to_low_and_can_be_turned_off(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("CLAIMDESK_LLM_REASONING_EFFORT", raising=False)
    assert load_settings().llm_reasoning_effort == "low"

    monkeypatch.setenv("CLAIMDESK_LLM_REASONING_EFFORT", "")
    assert load_settings().llm_reasoning_effort is None


GROQ_URL = "https://api.groq.com/openai/v1"


@pytest.mark.parametrize(
    ("base_url", "named_model", "expected"),
    [
        ("", None, "qwen/qwen3.8-27b"),
        (f"{GROQ_URL}/", None, "qwen/qwen3.8-27b"),
        ("https://llm.test/v1", None, None),
        ("https://llm.test/v1", "sees-things", "sees-things"),
        (GROQ_URL, "", None),
    ],
    ids=["default", "groq", "other-endpoint", "named", "turned-off"],
)
def test_the_vision_model_defaults_only_on_groq(
    monkeypatch: pytest.MonkeyPatch, base_url: str, named_model: str | None, expected: str | None
) -> None:
    monkeypatch.setenv("CLAIMDESK_LLM_BASE_URL", base_url)
    monkeypatch.delenv("CLAIMDESK_LLM_VISION_MODEL", raising=False)
    if named_model is not None:
        monkeypatch.setenv("CLAIMDESK_LLM_VISION_MODEL", named_model)

    assert load_settings().llm_vision_model == expected


def test_reading_quotes_needs_a_key(no_llm_keys: pytest.MonkeyPatch) -> None:
    assert not load_settings().can_read_quotes
