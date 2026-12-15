"""Cashless claims filed without an estimate, and the partner garage's quotation."""

from __future__ import annotations

import json
from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.api.test_customer import NEHA, customer_claim
from tests.conftest import png_bytes, sign_in, sign_in_staff


@pytest.fixture(autouse=True)
def signed_in_staff(client: TestClient) -> None:
    """These flows run as an administrator, who may take every ops action."""
    sign_in_staff(client)


GARAGE_LINES = [
    {"item": "Rear bumper", "part_type": "plastic", "amount_inr": 7000},
    {"item": "Paint", "part_type": "paint", "amount_inr": 3000},
    {"item": "Labour", "part_type": "labour", "amount_inr": 2000},
]


def file_cashless_without_estimate(client: TestClient, **overrides: Any) -> Any:
    body = customer_claim(documents_submitted=["RC", "DRIVING_LICENCE"], estimate=[]) | overrides
    sign_in(client, *NEHA)
    response = client.post(
        "/api/customer/claims",
        data={"claim": json.dumps(body)},
        files=[("files", ("bumper.png", png_bytes(), "image/png"))],
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_cashless_claim_without_an_estimate_waits_for_the_garage(client: TestClient) -> None:
    claim = file_cashless_without_estimate(client)

    assert claim["status"] == "with_garage"
    assert claim["payout_pending"] is True
    assert "REPAIR_ESTIMATE" not in claim["documents"]["required"]
    assert claim["documents"]["missing"] == []
    assert claim["needs_ncb_decision"] is False
    assert claim["next_action"]["owner"] == "garage"
    assert any("quotation" in note["message"] for note in claim["messages"])


def test_a_claim_with_an_estimate_has_a_known_payout(client: TestClient) -> None:
    sign_in(client, *NEHA)
    claims = client.get("/api/customer/claims").json()

    assert all(row["payout_pending"] is False for row in claims if row["claim_type"] != "theft")


def test_garage_quote_view_lists_waiting_claims(client: TestClient) -> None:
    claim = file_cashless_without_estimate(client)

    queue = client.get("/api/ops/claims", params={"view": "garage_quote"}).json()

    assert [row["claim_id"] for row in queue["claims"]] == [claim["claim_id"]]
    assert queue["counts"]["garage_quote"] == 1


def test_adding_the_garage_quote_reruns_the_rules(client: TestClient) -> None:
    claim_id = file_cashless_without_estimate(client)["claim_id"]

    response = client.post(
        f"/api/ops/claims/{claim_id}/garage-quote", json={"estimate": GARAGE_LINES}
    )

    assert response.status_code == 200, response.text
    detail = response.json()
    assert detail["status"] == "FAST_TRACK_APPROVED"
    assert detail["estimated_payable_inr"] == 6750
    assert "REPAIR_ESTIMATE" in detail["documents"]["submitted"]
    events = [event["event_type"] for event in detail["history"]]
    assert "GARAGE_QUOTE_ADDED" in events
    customer = client.get(f"/api/customer/claims/{claim_id}").json()
    assert customer["payout_pending"] is False


def test_garage_quote_is_refused_unless_the_claim_is_waiting(client: TestClient) -> None:
    response = client.post("/api/ops/claims/CL-0115/garage-quote", json={"estimate": GARAGE_LINES})

    assert response.status_code == 409


def test_garage_quote_needs_at_least_one_line(client: TestClient) -> None:
    claim_id = file_cashless_without_estimate(client)["claim_id"]

    response = client.post(f"/api/ops/claims/{claim_id}/garage-quote", json={"estimate": []})

    assert response.status_code == 422


def test_uploading_photos_later_moves_a_cashless_claim_to_the_garage(client: TestClient) -> None:
    sign_in(client, *NEHA)
    body = customer_claim(documents_submitted=["RC", "DRIVING_LICENCE"], estimate=[])
    claim = client.post("/api/customer/claims", data={"claim": json.dumps(body)}).json()
    assert claim["documents"]["missing"] == ["PHOTOS"]

    response = client.post(
        f"/api/customer/claims/{claim['claim_id']}/photos",
        files=[("files", ("a.png", png_bytes(), "image/png"))],
    )

    assert response.json()["status"] == "with_garage"


def test_the_live_preview_has_no_payout_or_ncb_warning_without_lines(client: TestClient) -> None:
    sign_in(client, *NEHA)
    body = {"claim_type": "glass", "incident_date": customer_claim()["incident_date"]}

    preview = client.post("/api/customer/estimate-preview", json=body).json()

    assert preview["payout_pending"] is True
    assert preview["ncb_advisory"] is False


def test_the_live_preview_prices_lines_as_before(client: TestClient) -> None:
    sign_in(client, *NEHA)
    body = {"claim_type": "accident", "incident_date": customer_claim()["incident_date"]}

    preview = client.post(
        "/api/customer/estimate-preview", json=body | {"estimate": GARAGE_LINES}
    ).json()

    assert preview["payout_pending"] is False
    assert preview["payout"]["payout_inr"] == 6750
