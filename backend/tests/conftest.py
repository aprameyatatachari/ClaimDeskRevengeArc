"""Shared fixtures: a fresh app on a temporary database for every test."""

from __future__ import annotations

import io
import json
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.config.settings import BACKEND_ROOT, Settings
from app.main import create_app

FIXTURES = Path(__file__).parent / "fixtures"


def make_settings(database_path: Path) -> Settings:
    return Settings(
        database_path=database_path,
        data_dir=BACKEND_ROOT / "data",
        demo_mode=True,
        session_secret="test-secret",
        session_ttl_seconds=3600,
        sla_interval_seconds=0,
        max_photo_bytes=1024 * 1024,
        cors_origins=(),
    )


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return make_settings(tmp_path / "claimdesk.sqlite3")


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings)) as test_client:
        yield test_client


@pytest.fixture
def practice_claims() -> dict[str, dict[str, Any]]:
    claims = json.loads((FIXTURES / "practice_claims.json").read_text(encoding="utf-8"))["claims"]
    return {claim["claim_id"]: claim for claim in claims}


@pytest.fixture
def practice_expected() -> list[dict[str, Any]]:
    expected: list[dict[str, Any]] = json.loads(
        (FIXTURES / "practice_expected.json").read_text(encoding="utf-8")
    )["expected"]
    return expected


def png_bytes(color: str = "red") -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (8, 8), color).save(buffer, format="PNG")
    return buffer.getvalue()


EXIF_IFD = 0x8769
DATE_TIME_ORIGINAL = 0x9003


def jpeg_bytes(taken_at: str) -> bytes:
    """A photo whose camera recorded this time, written the way cameras do."""
    exif = Image.Exif()
    exif.get_ifd(EXIF_IFD)[DATE_TIME_ORIGINAL] = taken_at
    buffer = io.BytesIO()
    Image.new("RGB", (8, 8), "blue").save(buffer, format="JPEG", exif=exif)
    return buffer.getvalue()


DEMO_PASSWORD = "claimdesk-demo"
ADMIN_EMAIL = "admin@claimdesk.test"
SENIOR_OPS_EMAIL = "senior@claimdesk.test"
OPS_EMAIL = "ops@claimdesk.test"


def sign_in_staff(client: TestClient, email: str = ADMIN_EMAIL) -> None:
    response = client.post("/api/staff/session", json={"email": email, "password": DEMO_PASSWORD})
    assert response.status_code == 200, response.text


# Demo customer accounts from backend/data/users.json, by the policy they hold.
DEMO_CUSTOMERS = {
    "MP-1006": "neha@demo.claimdesk.test",
    "MP-1011": "manoj@demo.claimdesk.test",
    "MP-1002": "sneha@demo.claimdesk.test",
    "MP-1022": "aditya@demo.claimdesk.test",
    "MP-1027": "harsh@demo.claimdesk.test",
}
TEST_PASSWORD = "a-strong-test-password"


def sign_in(client: TestClient, policy_no: str, reg_no: str) -> None:
    """Sign in as the customer holding this policy, registering one if nobody does yet."""
    email = DEMO_CUSTOMERS.get(policy_no.upper())
    if email:
        body = {"email": email, "password": DEMO_PASSWORD}
        response = client.post("/api/customer/session", json=body)
        assert response.status_code == 200, response.text
        return
    response = client.post(
        "/api/customer/register",
        json={
            "full_name": "Test Customer",
            "email": f"{policy_no.lower()}@example.test",
            "password": TEST_PASSWORD,
            "policy_no": policy_no,
            "reg_no": reg_no,
        },
    )
    assert response.status_code == 201, response.text
