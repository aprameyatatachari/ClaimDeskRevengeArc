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
