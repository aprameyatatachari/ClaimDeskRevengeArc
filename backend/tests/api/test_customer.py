"""Customer app flows: sign in, file with photos, track, respond."""

from __future__ import annotations

import json
from datetime import timedelta
from typing import Any

from fastapi.testclient import TestClient

from app.shared.clock import now_ist
from tests.conftest import png_bytes, sign_in, sign_in_staff

NEHA = ("MP-1006", "ka 03 lm 4321")
# Customer filings are reported "now", so incidents must be recent to avoid LATE_INTIMATION.
YESTERDAY = (now_ist() - timedelta(days=1)).date().isoformat()


def customer_claim(**overrides: Any) -> dict[str, Any]:
    claim: dict[str, Any] = {
        "claim_type": "accident",
        "incident_date": YESTERDAY,
        "garage_id": "G-01",
        "description": "Reversed into a pole.",
        "declarations": {
            "driver_had_valid_licence": True,
            "alcohol_involved": False,
            "commercial_use": False,
            "cause": "collision",
        },
        "documents_submitted": ["RC", "DRIVING_LICENCE", "REPAIR_ESTIMATE"],
        "estimate": [
            {"item": "Rear bumper", "part_type": "plastic", "amount_inr": 7000},
            {"item": "Paint", "part_type": "paint", "amount_inr": 3000},
            {"item": "Labour", "part_type": "labour", "amount_inr": 2000},
        ],
    }
    return claim | overrides


def file_with_photo(client: TestClient, **overrides: Any) -> Any:
    return client.post(
        "/api/customer/claims",
        data={"claim": json.dumps(customer_claim(**overrides))},
        files=[("files", ("bumper.png", png_bytes(), "image/png"))],
    )


def test_claims_need_a_session(client: TestClient) -> None:
    assert client.get("/api/customer/claims").status_code == 401


def test_filing_with_a_photo_counts_as_photos_and_fast_tracks(client: TestClient) -> None:
    sign_in(client, *NEHA)
    response = file_with_photo(client)
    assert response.status_code == 201, response.text
    claim = response.json()
    assert claim["status"] == "approved"
    assert claim["estimated_payable_inr"] == 6750
    assert "PHOTOS" in claim["documents"]["submitted"]
    assert claim["next_action"]["title"] == "Take your car to Silk Board Motors"
    assert len(claim["photos"]) == 1
    assert client.get(claim["photos"][0]["url"]).headers["content-type"] == "image/png"


def test_ticking_photos_without_uploading_does_not_count(client: TestClient) -> None:
    sign_in(client, *NEHA)
    body = customer_claim(
        documents_submitted=["RC", "DRIVING_LICENCE", "REPAIR_ESTIMATE", "PHOTOS"]
    )
    response = client.post("/api/customer/claims", data={"claim": json.dumps(body)})
    claim = response.json()
    assert claim["status"] == "needs_documents"
    assert claim["documents"]["missing"] == ["PHOTOS"]


def test_uploading_the_missing_photos_retriages(client: TestClient) -> None:
    sign_in(client, *NEHA)
    claim = client.post("/api/customer/claims", data={"claim": json.dumps(customer_claim())}).json()
    response = client.post(
        f"/api/customer/claims/{claim['claim_id']}/photos",
        files=[("files", ("a.png", png_bytes(), "image/png"))],
    )
    assert response.json()["status"] == "approved"
    assert any("added 1 photo" in item["message"] for item in response.json()["timeline"])


def test_a_file_that_is_not_an_image_is_rejected_and_nothing_is_saved(client: TestClient) -> None:
    sign_in(client, *NEHA)
    response = client.post(
        "/api/customer/claims",
        data={"claim": json.dumps(customer_claim())},
        files=[("files", ("notes.png", b"not an image", "image/png"))],
    )
    assert response.status_code == 422
    assert all(c["claim_id"] != "CL-0117" for c in client.get("/api/customer/claims").json())


def test_cannot_read_another_policys_claim(client: TestClient) -> None:
    sign_in(client, *NEHA)
    assert client.get("/api/customer/claims/CL-0115").status_code == 404


def test_ncb_advisory_then_proceed_fast_tracks(client: TestClient) -> None:
    sign_in(client, "MP-1011", "GJ-01-WX-7788")
    body = customer_claim(
        claim_type="glass",
        incident_date=YESTERDAY,
        garage_id="G-10",
        documents_submitted=["RC", "REPAIR_ESTIMATE"],
        estimate=[
            {"item": "Windshield", "part_type": "glass", "amount_inr": 3500},
            {"item": "Labour", "part_type": "labour", "amount_inr": 800},
        ],
    )
    claim = client.post(
        "/api/customer/claims",
        data={"claim": json.dumps(body)},
        files=[("files", ("w.png", png_bytes(), "image/png"))],
    ).json()
    assert claim["status"] == "decision_needed"
    assert claim["needs_ncb_decision"] is True

    decided = client.post(
        f"/api/customer/claims/{claim['claim_id']}/ncb-decision", json={"choice": "proceed"}
    )

    assert decided.json()["status"] == "approved"
    assert decided.json()["estimated_payable_inr"] == 3300


def test_acknowledging_the_ncb_warning_when_filing_skips_the_advisory(
    client: TestClient,
) -> None:
    sign_in(client, "MP-1011", "GJ-01-WX-7788")
    body = customer_claim(
        claim_type="glass",
        incident_date=YESTERDAY,
        garage_id="G-10",
        documents_submitted=["RC", "REPAIR_ESTIMATE"],
        estimate=[
            {"item": "Windshield", "part_type": "glass", "amount_inr": 3500},
            {"item": "Labour", "part_type": "labour", "amount_inr": 800},
        ],
        ncb_acknowledged=True,
    )

    claim = client.post(
        "/api/customer/claims",
        data={"claim": json.dumps(body)},
        files=[("files", ("w.png", png_bytes(), "image/png"))],
    ).json()

    assert claim["status"] == "approved"
    assert claim["needs_ncb_decision"] is False
    assert claim["estimated_payable_inr"] == 3300


def test_ncb_withdraw_keeps_the_bonus(client: TestClient) -> None:
    sign_in(client, "MP-1011", "GJ-01-WX-7788")
    body = customer_claim(
        claim_type="glass",
        incident_date=YESTERDAY,
        garage_id="G-10",
        documents_submitted=["RC", "REPAIR_ESTIMATE"],
        estimate=[{"item": "Windshield", "part_type": "glass", "amount_inr": 3500}],
    )
    claim = client.post(
        "/api/customer/claims",
        data={"claim": json.dumps(body)},
        files=[("files", ("w.png", png_bytes(), "image/png"))],
    ).json()

    withdrawn = client.post(
        f"/api/customer/claims/{claim['claim_id']}/ncb-decision", json={"choice": "withdraw"}
    )

    assert withdrawn.json()["status"] == "withdrawn"
    assert withdrawn.json()["can_upload"] is False


def test_recommended_rejection_looks_like_review_and_hides_money(client: TestClient) -> None:
    sign_in(client, *NEHA)
    body = customer_claim(
        declarations={
            "driver_had_valid_licence": True,
            "alcohol_involved": True,
            "commercial_use": False,
            "cause": "collision",
        }
    )
    claim = client.post(
        "/api/customer/claims",
        data={"claim": json.dumps(body)},
        files=[("files", ("a.png", png_bytes(), "image/png"))],
    ).json()
    assert claim["status"] == "under_review"
    assert claim["status_label"] == "Under review"
    assert claim["estimated_payable_inr"] is None
    assert claim["payout"] is None
    assert [m["template"] for m in claim["messages"]] == ["ACK"]


def test_estimate_preview_shows_the_breakdown(client: TestClient) -> None:
    sign_in(client, *NEHA)
    response = client.post(
        "/api/customer/estimate-preview",
        json={
            "claim_type": "accident",
            "incident_date": YESTERDAY,
            "estimate": customer_claim()["estimate"],
        },
    )
    preview = response.json()
    assert preview["payout"]["payout_inr"] == 6750
    assert [line["depreciation_percent"] for line in preview["payout"]["lines"]] == [50, 25, 0]
    assert preview["ncb_advisory"] is False
    assert preview["policy_active"] is True


def test_a_just_filed_claim_can_be_taken_back_with_its_answers(client: TestClient) -> None:
    sign_in(client, *NEHA)
    claim = file_with_photo(client).json()
    assert claim["take_back_until"] is not None

    response = client.post(f"/api/customer/claims/{claim['claim_id']}/take-back")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["claim"]["status"] == "withdrawn"
    assert body["claim"]["take_back_until"] is None
    assert body["draft"]["estimate"] == customer_claim()["estimate"]
    assert body["draft"]["documents_submitted"] == ["DRIVING_LICENCE", "RC", "REPAIR_ESTIMATE"]


def test_a_claim_staff_have_handled_cannot_be_taken_back(client: TestClient) -> None:
    sign_in(client, *NEHA)
    claim_id = file_with_photo(client, garage_id="G-02").json()["claim_id"]
    sign_in_staff(client)
    client.patch(f"/api/ops/claims/{claim_id}", json={"internal_note": "Looked at it."})
    sign_in(client, *NEHA)

    assert client.get(f"/api/customer/claims/{claim_id}").json()["take_back_until"] is None
    assert client.post(f"/api/customer/claims/{claim_id}/take-back").status_code == 409


def test_policy_health_counts_a_fast_tracked_claim(client: TestClient) -> None:
    sign_in(client, *NEHA)
    before = client.get("/api/customer/policy-health").json()
    file_with_photo(client)

    after = client.get("/api/customer/policy-health").json()

    assert after["approved_claims_this_year"] == before["approved_claims_this_year"] + 1
    assert after["idv_left_inr"] == before["idv_left_inr"] - 6750
    assert after["end_date"] == before["end_date"]


def test_a_claim_in_review_says_when_to_expect_a_decision(client: TestClient) -> None:
    sign_in(client, *NEHA)
    expensive = [{"item": "Door", "part_type": "metal", "amount_inr": 60_000}]

    in_review = file_with_photo(client, garage_id="G-02", estimate=expensive).json()
    decided = client.get("/api/customer/claims/CL-0104").json()

    assert in_review["status"] == "under_review"
    assert in_review["decision_eta"]["basis"] == "promise"
    assert in_review["decision_eta"]["is_overdue"] is False
    assert decided["decision_eta"] is None
