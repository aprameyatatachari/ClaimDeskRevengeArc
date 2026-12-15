"""Only senior ops and admins decide money and rejections; ops escalate with a tag."""

from __future__ import annotations

import sqlite3
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.shared.database import SCHEMA, SCHEMA_VERSION, connect, create_schema
from tests.api.test_garage_quote import GARAGE_LINES, file_cashless_without_estimate
from tests.conftest import OPS_EMAIL, SENIOR_OPS_EMAIL, sign_in_staff

# CL-0115 is in MANUAL_REVIEW in the seed, with an engine estimate of ₹21,600.
CLAIM = "CL-0115"


def patch(client: TestClient, **body: Any) -> Any:
    return client.patch(f"/api/ops/claims/{CLAIM}", json=body)


@pytest.mark.parametrize(
    "body",
    [
        {"status": "APPROVED", "approved_amount_inr": 21_600},
        {"status": "REJECTED", "public_message": "Not covered."},
    ],
    ids=["approve", "reject"],
)
def test_ops_cannot_approve_or_reject(client: TestClient, body: dict[str, Any]) -> None:
    sign_in_staff(client, OPS_EMAIL)

    response = patch(client, **body)

    assert response.status_code == 403
    assert "Escalate" in response.json()["detail"]
    assert client.get(f"/api/ops/claims/{CLAIM}").json()["status"] == "MANUAL_REVIEW"


def test_ops_cannot_enter_estimate_lines(client: TestClient) -> None:
    claim = file_cashless_without_estimate(client)
    sign_in_staff(client, OPS_EMAIL)

    response = client.post(
        f"/api/ops/claims/{claim['claim_id']}/garage-quote", json={"estimate": GARAGE_LINES}
    )

    assert response.status_code == 403


def test_senior_ops_can_enter_estimate_lines(client: TestClient) -> None:
    claim = file_cashless_without_estimate(client)
    sign_in_staff(client, SENIOR_OPS_EMAIL)

    response = client.post(
        f"/api/ops/claims/{claim['claim_id']}/garage-quote", json={"estimate": GARAGE_LINES}
    )

    assert response.status_code == 200
    assert response.json()["history"][-2]["actor"] == "Rohan Iyer (senior ops)"


def test_senior_ops_can_approve(client: TestClient) -> None:
    sign_in_staff(client, SENIOR_OPS_EMAIL)

    response = patch(client, status="APPROVED", approved_amount_inr=21_600)

    assert response.status_code == 200
    assert response.json()["status"] == "APPROVED"


def test_ops_only_see_the_moves_they_may_make(client: TestClient) -> None:
    sign_in_staff(client, OPS_EMAIL)

    detail = client.get(f"/api/ops/claims/{CLAIM}").json()

    assert detail["can_decide"] is False
    assert "APPROVED" not in detail["allowed_transitions"]
    assert "REJECTED" not in detail["allowed_transitions"]
    assert "SENIOR_REVIEW" in detail["allowed_transitions"]


def test_ops_escalate_with_a_tag_that_shows_in_the_queue(client: TestClient) -> None:
    sign_in_staff(client, OPS_EMAIL)

    response = patch(client, status="SENIOR_REVIEW", escalation_tag="READY_TO_APPROVE")

    assert response.status_code == 200
    queue = client.get("/api/ops/claims", params={"view": "senior_review"}).json()["claims"]
    row = next(row for row in queue if row["claim_id"] == CLAIM)
    assert row["escalation_tag"] == "READY_TO_APPROVE"
    assert row["escalation_label"] == "Checked and ready to approve"


def test_escalating_without_a_tag_is_refused(client: TestClient) -> None:
    sign_in_staff(client, OPS_EMAIL)

    response = patch(client, status="SENIOR_REVIEW")

    assert response.status_code == 422
    assert "Tag" in response.json()["detail"]


def test_the_other_tag_needs_a_note(client: TestClient) -> None:
    sign_in_staff(client, OPS_EMAIL)

    assert patch(client, status="SENIOR_REVIEW", escalation_tag="OTHER").status_code == 422
    assert (
        patch(
            client, status="SENIOR_REVIEW", escalation_tag="OTHER", internal_note="Odd photos."
        ).status_code
        == 200
    )


def test_a_tag_only_goes_with_senior_review(client: TestClient) -> None:
    sign_in_staff(client, OPS_EMAIL)

    response = patch(client, internal_note="note", escalation_tag="HIGH_VALUE")

    assert response.status_code == 422


def test_the_tag_clears_once_the_senior_decides(client: TestClient) -> None:
    sign_in_staff(client, OPS_EMAIL)
    patch(client, status="SENIOR_REVIEW", escalation_tag="READY_TO_APPROVE")
    sign_in_staff(client, SENIOR_OPS_EMAIL)

    detail = patch(client, status="APPROVED", approved_amount_inr=21_600).json()

    assert detail["escalation_tag"] is None


def test_an_old_database_gains_the_escalation_column(tmp_path: Path) -> None:
    connection = connect(tmp_path / "old.sqlite3")
    connection.executescript(SCHEMA)
    connection.execute("PRAGMA user_version = 1")

    create_schema(connection)

    columns = {row["name"] for row in connection.execute("PRAGMA table_info(claims)")}
    version = connection.execute("PRAGMA user_version").fetchone()[0]
    connection.close()
    assert "escalation_tag" in columns
    assert version == SCHEMA_VERSION


def test_migrations_are_not_applied_twice(tmp_path: Path) -> None:
    connection = connect(tmp_path / "db.sqlite3")
    create_schema(connection)

    try:
        create_schema(connection)
    except sqlite3.OperationalError as error:  # pragma: no cover - the failure we guard against
        pytest.fail(f"a migration ran twice: {error}")
    finally:
        connection.close()
