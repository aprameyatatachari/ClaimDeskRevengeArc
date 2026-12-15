"""The Part C contract, checked the way the judges' script checks it."""

from __future__ import annotations

from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.conftest import sign_in_staff


@pytest.fixture(autouse=True)
def signed_in_staff(client: TestClient) -> None:
    """These flows run as an administrator, who may take every ops action."""
    sign_in_staff(client)


PRACTICE_IDS = ["PC-1", "PC-2", "PC-3", "PC-4", "PC-5", "PC-6", "PC-7"]


@pytest.mark.parametrize("claim_id", PRACTICE_IDS)
def test_practice_claim_matches_expected_after_reset(
    client: TestClient,
    claim_id: str,
    practice_claims: dict[str, dict[str, Any]],
    practice_expected: list[dict[str, Any]],
) -> None:
    expected = next(item for item in practice_expected if item["claim_id"] == claim_id)
    assert client.post("/api/admin/reset", json={}).status_code == 200

    response = client.post("/api/claims", json=practice_claims[claim_id])

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["claim_id"] == claim_id
    assert body["status"] == expected["status"]
    assert sorted(body["flags"]) == sorted(expected["flags"])
    assert body["estimated_payable_inr"] == expected["estimated_payable_inr"]
    assert sorted(body["missing_documents"]) == sorted(expected["missing_documents"])
    assert body["notifications"] == expected["notifications"]
    assert body["reason"].startswith(body["matched_rule"])


def test_reset_restores_exactly_the_seed(
    client: TestClient, practice_claims: dict[str, dict[str, Any]]
) -> None:
    client.post("/api/claims", json=practice_claims["PC-1"])
    client.post("/api/admin/run-sla", json={"now": "2026-12-30T10:00:00"})

    assert client.post("/api/admin/reset", json={}).json() == {"ok": True, "claims": 13}

    queue = client.get("/api/ops/claims").json()
    statuses = {row["claim_id"]: row["status"] for row in queue["claims"]}
    assert len(statuses) == 13
    assert statuses["CL-0113"] == "DOCS_PENDING"
    assert statuses["CL-0116"] == "SENIOR_REVIEW"
    assert "PC-1" not in statuses


def test_run_sla_on_seed_data(client: TestClient) -> None:
    client.post("/api/admin/reset", json={})

    response = client.post("/api/admin/run-sla", json={"now": "2026-12-12T18:00:00"})

    actions = {(a["claim_id"], a["action"]) for a in response.json()["actions"]}
    assert actions == {
        ("CL-0111", "REMINDER_SENT"),
        ("CL-0113", "AUTO_CLOSED"),
        ("CL-0115", "SLA_BREACH"),
    }


def test_run_sla_does_not_repeat_a_breach_alert(client: TestClient) -> None:
    client.post("/api/admin/reset", json={})
    client.post("/api/admin/run-sla", json={"now": "2026-12-12T18:00:00"})

    second = client.post("/api/admin/run-sla", json={"now": "2026-12-12T19:00:00"}).json()

    assert ("CL-0115", "SLA_BREACH") not in {
        (a["claim_id"], a["action"]) for a in second["actions"]
    }


def test_run_sla_applies_changes(client: TestClient) -> None:
    client.post("/api/admin/reset", json={})
    client.post("/api/admin/run-sla", json={"now": "2026-12-12T18:00:00"})

    closed = client.get("/api/ops/claims/CL-0113").json()
    reminded = client.get("/api/ops/claims/CL-0111").json()

    assert closed["status"] == "AUTO_CLOSED"
    assert reminded["reminders_sent"] == 2
    assert any(n["template"] == "REMINDER" for n in reminded["notifications"])


def test_generated_claim_ids_continue_after_the_seed(
    client: TestClient, practice_claims: dict[str, dict[str, Any]]
) -> None:
    body = {key: value for key, value in practice_claims["PC-1"].items() if key != "claim_id"}
    assert client.post("/api/claims", json=body).json()["claim_id"] == "CL-0117"


def test_duplicate_claim_id_is_a_conflict(
    client: TestClient, practice_claims: dict[str, dict[str, Any]]
) -> None:
    client.post("/api/claims", json=practice_claims["PC-1"])
    assert client.post("/api/claims", json=practice_claims["PC-1"]).status_code == 409


@pytest.mark.parametrize(
    ("change", "message"),
    [
        ({"policy_no": "MP-0000"}, "Policy MP-0000 was not found."),
        ({"garage_id": "G-99"}, "Garage G-99 was not found."),
        ({"reg_no": "XX-00-XX-0000"}, "The vehicle registration doesn't match this policy."),
        (
            {"reported_at": "2026-11-30T10:00:00"},
            "The claim can't be reported before the incident happened.",
        ),
    ],
)
def test_business_validation_errors(
    client: TestClient,
    practice_claims: dict[str, dict[str, Any]],
    change: dict[str, Any],
    message: str,
) -> None:
    body = practice_claims["PC-1"] | change | {"claim_id": None}
    response = client.post("/api/claims", json=body)
    assert response.status_code == 422
    assert response.json()["detail"] == message


@pytest.mark.parametrize(
    "change",
    [
        {"estimate": [{"item": "Bumper", "part_type": "carbon", "amount_inr": 100}]},
        {"estimate": [{"item": "Car", "part_type": "total", "amount_inr": 100}]},
        {"estimate": [{"item": "Bumper", "part_type": "plastic", "amount_inr": 0}]},
        {"documents_submitted": ["RC", "PASSPORT"]},
        {"declarations": {"driver_had_valid_licence": True}},
        {"claim_type": "fire"},
    ],
)
def test_schema_validation_errors(
    client: TestClient, practice_claims: dict[str, dict[str, Any]], change: dict[str, Any]
) -> None:
    response = client.post("/api/claims", json=practice_claims["PC-1"] | change)
    assert response.status_code == 422


def test_theft_without_garage_is_accepted(
    client: TestClient, practice_claims: dict[str, dict[str, Any]]
) -> None:
    body = practice_claims["PC-5"] | {"garage_id": None}
    response = client.post("/api/claims", json=body)
    assert response.status_code == 201
    assert response.json()["status"] == "SENIOR_REVIEW"


def test_data_survives_a_restart(settings: Any, practice_claims: dict[str, dict[str, Any]]) -> None:
    from app.main import create_app

    with TestClient(create_app(settings)) as first:
        first.post("/api/claims", json=practice_claims["PC-1"])
    with TestClient(create_app(settings)) as second:
        sign_in_staff(second)
        assert second.get("/api/ops/claims/PC-1").status_code == 200
