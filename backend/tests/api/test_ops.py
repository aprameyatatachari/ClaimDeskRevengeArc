"""Ops app flows: queue, guarded actions, audit trail, analytics."""

from __future__ import annotations

from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.conftest import jpeg_bytes, png_bytes, sign_in, sign_in_staff


@pytest.fixture(autouse=True)
def signed_in_staff(client: TestClient) -> None:
    """These flows run as an administrator, who may take every ops action."""
    sign_in_staff(client)


def patch(client: TestClient, claim_id: str, **body: Any) -> Any:
    return client.patch(f"/api/ops/claims/{claim_id}", json=body)


def test_queue_defaults_to_oldest_first_with_view_counts(client: TestClient) -> None:
    queue = client.get("/api/ops/claims").json()
    reported = [row["reported_at"] for row in queue["claims"]]
    assert reported == sorted(reported)
    assert queue["total"] == 13
    assert queue["counts"]["needs_action"] == 2
    assert queue["counts"]["docs_pending"] == 4


def test_queue_filters_and_search(client: TestClient) -> None:
    by_status = client.get("/api/ops/claims", params={"status": "DOCS_PENDING"}).json()["claims"]
    by_reg = client.get("/api/ops/claims", params={"q": "gj01wx"}).json()["claims"]
    by_type = client.get("/api/ops/claims", params={"claim_type": "theft"}).json()["claims"]
    assert {row["status"] for row in by_status} == {"DOCS_PENDING"}
    assert {row["policy_no"] for row in by_reg} == {"MP-1011"}
    assert [row["claim_id"] for row in by_type] == ["CL-0116"]


def test_claim_detail_has_everything_ops_needs(client: TestClient) -> None:
    detail = client.get("/api/ops/claims/CL-0115").json()
    assert detail["policy"]["vehicle"]["make_model"] == "Maruti Swift"
    assert detail["decision"]["payout"]["lines"]
    assert detail["history"][0]["event_type"] == "FILED"
    assert "APPROVED" in detail["allowed_transitions"]


def test_approval_needs_an_amount_within_idv(client: TestClient) -> None:
    assert patch(client, "CL-0115", status="APPROVED").status_code == 422
    assert (
        patch(client, "CL-0115", status="APPROVED", approved_amount_inr=900_000).status_code == 422
    )


def test_approving_above_the_estimate_needs_a_note(client: TestClient) -> None:
    estimate = client.get("/api/ops/claims/CL-0115").json()["estimated_payable_inr"]
    above = estimate + 500
    assert patch(client, "CL-0115", status="APPROVED", approved_amount_inr=above).status_code == 422
    ok = patch(
        client,
        "CL-0115",
        status="APPROVED",
        approved_amount_inr=above,
        internal_note="Survey added grille clips.",
    )
    assert ok.status_code == 200
    assert ok.json()["status"] == "APPROVED"
    assert ok.json()["notifications"][0]["template"] == "APPROVED"


def test_rejection_needs_a_reason_and_tells_the_customer(client: TestClient) -> None:
    assert patch(client, "CL-0116", status="REJECTED").status_code == 422
    done = patch(
        client,
        "CL-0116",
        status="REJECTED",
        public_message="The FIR does not match the incident date.",
    )
    assert done.json()["status"] == "REJECTED"
    assert done.json()["notifications"][0]["template"] == "REJECTED"


@pytest.mark.parametrize(
    ("claim_id", "target"),
    [("CL-0101", "MANUAL_REVIEW"), ("CL-0115", "SETTLED"), ("CL-0115", "MANUAL_REVIEW")],
)
def test_disallowed_transitions_are_conflicts(
    client: TestClient, claim_id: str, target: str
) -> None:
    assert patch(client, claim_id, status=target).status_code == 409


def test_internal_notes_never_reach_the_customer(client: TestClient) -> None:
    patch(
        client,
        "CL-0104",
        internal_note="Check the windshield invoice.",
        public_message="We're on it.",
    )
    sign_in(client, "MP-1006", "KA-03-LM-4321")
    claim = client.get("/api/customer/claims/CL-0104").json()
    text = str(claim)
    assert "We're on it." in text
    assert "windshield invoice" not in text


def test_requested_photo_goes_back_to_review_when_uploaded(client: TestClient) -> None:
    patch(
        client,
        "CL-0115",
        status="DOCS_PENDING",
        requested_documents=["PHOTOS"],
        public_message="Please add a photo of the grille.",
    )
    sign_in(client, "MP-1002", "MH-12-CD-5678")
    assert client.get("/api/customer/claims/CL-0115").json()["status"] == "needs_documents"

    client.post(
        "/api/customer/claims/CL-0115/photos",
        files=[("files", ("g.png", png_bytes(), "image/png"))],
    )

    detail = client.get("/api/ops/claims/CL-0115").json()
    assert detail["status"] == "MANUAL_REVIEW"
    assert len(detail["photos"]) == 1


def test_only_ops_see_that_a_photo_predates_the_incident(client: TestClient) -> None:
    sign_in(client, "MP-1002", "MH-12-CD-5678")
    client.post(
        "/api/customer/claims/CL-0115/photos",
        files=[("files", ("old.jpg", jpeg_bytes("2020:01:01 10:00:00"), "image/jpeg"))],
    )

    [ops_photo] = client.get("/api/ops/claims/CL-0115").json()["photos"]
    [customer_photo] = client.get("/api/customer/claims/CL-0115").json()["photos"]

    assert ops_photo["date_check"] == "before_incident"
    assert ops_photo["taken_at"] == "2020-01-01T10:00:00"
    assert "date_check" not in customer_photo
    assert "taken_at" not in customer_photo


def test_every_change_is_audited(client: TestClient) -> None:
    patch(
        client,
        "CL-0115",
        status="SENIOR_REVIEW",
        escalation_tag="HIGH_VALUE",
        internal_note="Bonnet damage looks structural.",
    )
    history = client.get("/api/ops/claims/CL-0115").json()["history"]
    last = history[-1]
    assert (last["actor"], last["from_status"], last["to_status"]) == (
        "Meera Nair (an administrator)",
        "MANUAL_REVIEW",
        "SENIOR_REVIEW",
    )
    assert last["internal_note"] == (
        "Escalated: High value or total loss. Bonnet damage looks structural."
    )


def test_analytics_summarises_the_seed(client: TestClient) -> None:
    analytics = client.get("/api/ops/analytics", params={"now": "2026-12-12T18:00:00"}).json()
    assert analytics["load"]["total_claims"] == 13
    assert analytics["sla"]["breached_claim_ids"] == ["CL-0115"]
    assert analytics["money"]["settled_total_inr"] == 18000 + 26500 + 5875 + 26500
    assert len(analytics["intake"]) == 30
    assert analytics["document_chase"]["docs_pending"] == 4
    assert 0 <= analytics["automation"]["straight_through_rate"] <= 1


def test_reset_is_refused_outside_demo_mode(settings: Any) -> None:
    from dataclasses import replace

    from app.main import create_app

    with TestClient(create_app(replace(settings, demo_mode=False))) as live:
        assert live.post("/api/admin/reset", json={}).status_code == 403
