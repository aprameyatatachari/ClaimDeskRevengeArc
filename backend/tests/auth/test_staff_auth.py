"""Staff sign-in, sessions and which endpoints need one."""

from __future__ import annotations

from dataclasses import replace
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config.settings import Settings
from app.features.auth.service import MAX_FAILED_LOGINS
from app.main import create_app
from tests.conftest import (
    ADMIN_EMAIL,
    DEMO_PASSWORD,
    OPS_EMAIL,
    SENIOR_OPS_EMAIL,
    make_settings,
    sign_in,
    sign_in_staff,
)

STAFF_ONLY_PATHS = ["/api/ops/claims", "/api/ops/claims/CL-0115", "/api/ops/analytics"]


def attempt(client: TestClient, email: str, password: str) -> int:
    response = client.post("/api/staff/session", json={"email": email, "password": password})
    return response.status_code


@pytest.mark.parametrize("path", STAFF_ONLY_PATHS)
def test_ops_endpoints_need_a_signed_in_staff_member(client: TestClient, path: str) -> None:
    assert client.get(path).status_code == 401


def test_judging_endpoints_stay_open_without_a_session(client: TestClient) -> None:
    assert client.get("/api/garages").status_code == 200
    assert client.get("/api/meta").status_code == 200
    assert client.post("/api/admin/reset").status_code == 200


@pytest.mark.parametrize(
    ("email", "role"),
    [(ADMIN_EMAIL, "admin"), (SENIOR_OPS_EMAIL, "senior_ops"), (OPS_EMAIL, "ops")],
)
def test_demo_staff_sign_in_with_their_role(client: TestClient, email: str, role: str) -> None:
    sign_in_staff(client, email)

    me = client.get("/api/staff/session").json()

    assert me["role"] == role
    assert "password_hash" not in me
    assert client.get("/api/ops/claims").status_code == 200


def test_email_is_matched_without_case_or_spaces(client: TestClient) -> None:
    assert attempt(client, "  Admin@ClaimDesk.TEST ", DEMO_PASSWORD) == 200


def test_wrong_password_and_unknown_email_get_the_same_answer(client: TestClient) -> None:
    wrong = client.post("/api/staff/session", json={"email": OPS_EMAIL, "password": "nope"})
    unknown = client.post(
        "/api/staff/session", json={"email": "nobody@claimdesk.test", "password": "nope"}
    )

    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()


def test_locks_the_account_after_five_wrong_passwords(client: TestClient) -> None:
    for _ in range(MAX_FAILED_LOGINS):
        assert attempt(client, OPS_EMAIL, "wrong-password") == 401

    response = client.post(
        "/api/staff/session", json={"email": OPS_EMAIL, "password": DEMO_PASSWORD}
    )

    assert response.status_code == 401
    assert "Too many" in response.json()["detail"]


def test_a_right_password_clears_earlier_failures(client: TestClient) -> None:
    for _ in range(MAX_FAILED_LOGINS - 1):
        attempt(client, OPS_EMAIL, "wrong-password")
    assert attempt(client, OPS_EMAIL, DEMO_PASSWORD) == 200

    assert attempt(client, OPS_EMAIL, "wrong-password") == 401
    assert attempt(client, OPS_EMAIL, DEMO_PASSWORD) == 200


def test_signing_out_ends_the_session(client: TestClient) -> None:
    sign_in_staff(client)

    assert client.delete("/api/staff/session").status_code == 204

    assert client.get("/api/ops/claims").status_code == 401


def test_a_tampered_cookie_is_refused(client: TestClient) -> None:
    client.cookies.set("claimdesk_staff", "forged-token")

    assert client.get("/api/staff/session").status_code == 401


def test_customer_session_does_not_open_the_ops_desk(client: TestClient) -> None:
    sign_in(client, "MP-1006", "KA-03-LM-4321")

    assert client.get("/api/ops/claims").status_code == 401


def _settings_without_demo(
    tmp_path: Path, admin_email: str | None = None, admin_password: str | None = None
) -> Settings:
    return replace(
        make_settings(tmp_path / "db.sqlite3"),
        demo_mode=False,
        admin_email=admin_email,
        admin_password=admin_password,
    )


def test_outside_demo_mode_there_are_no_demo_accounts(tmp_path: Path) -> None:
    with TestClient(create_app(_settings_without_demo(tmp_path))) as client:
        assert attempt(client, ADMIN_EMAIL, DEMO_PASSWORD) == 401


def test_outside_demo_mode_the_admin_comes_from_settings(tmp_path: Path) -> None:
    settings = _settings_without_demo(
        tmp_path, admin_email="Boss@Example.test", admin_password="a-long-password"
    )

    with TestClient(create_app(settings)) as client:
        assert attempt(client, "boss@example.test", "a-long-password") == 200
        assert client.get("/api/staff/session").json()["role"] == "admin"


def test_a_short_bootstrap_admin_password_stops_start_up(tmp_path: Path) -> None:
    settings = _settings_without_demo(
        tmp_path, admin_email="boss@example.test", admin_password="short"
    )

    with pytest.raises(RuntimeError, match="at least"), TestClient(create_app(settings)):
        pass
