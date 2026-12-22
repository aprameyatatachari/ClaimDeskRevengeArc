"""Level 3B reviewer copilot: investigates through tools, proposes, never decides."""

from __future__ import annotations

from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.features.agents.llm import Message
from tests.agents.fakes import ScriptedModel, calls, says, tool_results, use_model
from tests.conftest import sign_in_staff


@pytest.fixture(autouse=True)
def signed_in_staff(client: TestClient) -> None:
    """These flows run as an administrator, who may take every ops action."""
    sign_in_staff(client)


MANUAL = "CL-0115"
SENIOR = "CL-0116"
DOCS_PENDING = "CL-0111"


def request_documents(**overrides: Any) -> dict[str, Any]:
    proposal: dict[str, Any] = {
        "decision": "REQUEST_DOCUMENTS",
        "requested_documents": ["FIR"],
        "reasons": ["Another claim on this policy is within 3 days (DUPLICATE_SUSPECTED)."],
        "clause_refs": ["B2", "R5"],
        "customer_message": "Please send a copy of the police report so we can continue.",
        "internal_note": "Possible duplicate; check before approving.",
    }
    return proposal | overrides


def investigate(client: TestClient, claim_id: str = MANUAL) -> Message:
    """The look-ups the copilot must make before it may propose."""
    policy_no = client.get(f"/api/ops/claims/{claim_id}").json()["policy_no"]
    return calls(
        ("get_policy", {"policy_no": policy_no}),
        ("get_claim_history", {"policy_no": policy_no}),
        ("calculate_payout", {"claim_id": claim_id}),
        ("check_flags", {"claim_id": claim_id}),
    )


def review(client: TestClient, model: ScriptedModel, claim_id: str = MANUAL) -> Any:
    use_model(client, model)
    return client.post(f"/api/ops/claims/{claim_id}/copilot", json={})


def test_status_says_the_agents_are_off_without_a_key(client: TestClient) -> None:
    assert client.get("/api/agents/status").json() == {
        "enabled": False,
        "model": None,
        "reads_quotes": False,
    }


def test_reviewing_without_a_key_is_unavailable(client: TestClient) -> None:
    response = client.post(f"/api/ops/claims/{MANUAL}/copilot", json={})

    assert response.status_code == 503


def test_the_copilot_investigates_and_proposes_without_changing_the_claim(
    client: TestClient,
) -> None:
    before = client.get(f"/api/ops/claims/{MANUAL}").json()
    model = ScriptedModel(
        investigate(client),
        calls(("get_rules", {"part": "B"})),
        calls(("submit_recommendation", request_documents())),
        says("I recommend asking for the FIR first (B2, R5)."),
    )

    response = review(client, model)

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["recommendation"]["status"] == "DOCS_PENDING"
    assert body["recommendation"]["requested_documents"] == ["FIR"]
    assert body["outcome"] is None
    assert [call["name"] for call in body["tool_calls"]] == [
        "get_policy",
        "get_claim_history",
        "calculate_payout",
        "check_flags",
        "get_rules",
        "submit_recommendation",
    ]
    assert body["transcript"][-1]["content"].startswith("I recommend")
    after = client.get(f"/api/ops/claims/{MANUAL}").json()
    assert after["status"] == before["status"] == "MANUAL_REVIEW"


def test_the_tools_return_real_claim_data(client: TestClient) -> None:
    model = ScriptedModel(
        calls(("check_flags", {"claim_id": MANUAL}), ("calculate_payout", {"claim_id": MANUAL})),
        says("Done."),
    )

    review(client, model)

    flags, payout = tool_results(model.requests[1])
    assert flags["status"] == "MANUAL_REVIEW"
    assert flags["matched_rule"]
    assert payout["payout"]["payout_inr"] >= 0
    assert "Review claim CL-0115" in model.requests[0][1]["content"]


def test_the_proposal_is_in_the_audit_trail_but_not_shown_to_the_customer(
    client: TestClient,
) -> None:
    model = ScriptedModel(
        investigate(client), calls(("submit_recommendation", request_documents())), says("Done.")
    )

    review(client, model)

    history = client.get(f"/api/ops/claims/{MANUAL}").json()["history"]
    proposal = [event for event in history if event["event_type"] == "COPILOT_RECOMMENDED"]
    assert len(proposal) == 1
    assert proposal[0]["public_message"] is None
    assert "DOCS_PENDING" in proposal[0]["internal_note"]


def test_an_approval_above_the_idv_is_refused_and_not_saved(client: TestClient) -> None:
    too_much = request_documents(decision="APPROVE", approved_amount_inr=99_00_00_000)
    model = ScriptedModel(
        investigate(client),
        calls(("submit_recommendation", too_much)),
        says("I couldn't make a valid proposal."),
    )

    body = review(client, model).json()

    assert body["recommendation"] is None
    assert "IDV" in body["tool_calls"][-1]["result"]["error"]


def test_a_decision_the_status_does_not_allow_is_refused(client: TestClient) -> None:
    model = ScriptedModel(
        investigate(client, SENIOR),
        calls(("submit_recommendation", request_documents(decision="ESCALATE_TO_SENIOR"))),
        says("Okay."),
    )

    body = review(client, model, SENIOR).json()

    assert "isn't possible" in body["tool_calls"][-1]["result"]["error"]


def test_only_claims_in_review_can_be_reviewed(client: TestClient) -> None:
    response = review(client, ScriptedModel(), DOCS_PENDING)

    assert response.status_code == 409


def test_the_latest_review_can_be_read_back(client: TestClient) -> None:
    assert client.get(f"/api/ops/claims/{MANUAL}/copilot").json() is None
    review(client, ScriptedModel(says("Nothing to add.")))

    latest = client.get(f"/api/ops/claims/{MANUAL}/copilot").json()

    assert latest["transcript"][-1]["content"] == "Nothing to add."


def test_a_follow_up_continues_the_same_review(client: TestClient) -> None:
    model = ScriptedModel(
        investigate(client),
        calls(("submit_recommendation", request_documents())),
        says("Asking for the FIR."),
        says("Because the dates overlap with another claim."),
    )
    first = review(client, model).json()

    follow_up = client.post(
        f"/api/ops/copilot/{first['conversation_id']}/messages", json={"message": "Why?"}
    )

    assert follow_up.status_code == 200
    assert follow_up.json()["transcript"][-2:] == [
        {"role": "user", "content": "Why?"},
        {"role": "assistant", "content": "Because the dates overlap with another claim."},
    ]
    assert follow_up.json()["recommendation"]["status"] == "DOCS_PENDING"


def test_the_reviewers_outcome_is_recorded_once(client: TestClient) -> None:
    model = ScriptedModel(
        investigate(client), calls(("submit_recommendation", request_documents())), says("Done.")
    )
    conversation_id = review(client, model).json()["conversation_id"]

    first = client.post(f"/api/ops/copilot/{conversation_id}/outcome", json={"outcome": "edited"})
    second = client.post(
        f"/api/ops/copilot/{conversation_id}/outcome", json={"outcome": "dismissed"}
    )

    assert first.json()["outcome"] == "edited"
    assert second.status_code == 409
    history = client.get(f"/api/ops/claims/{MANUAL}").json()["history"]
    assert any(event["event_type"] == "COPILOT_OUTCOME" for event in history)


def test_a_proposal_before_investigating_is_refused(client: TestClient) -> None:
    model = ScriptedModel(
        calls(("check_flags", {"claim_id": MANUAL})),
        calls(("submit_recommendation", request_documents())),
        says("I need to look further."),
    )

    body = review(client, model).json()

    assert body["recommendation"] is None
    error = body["tool_calls"][-1]["result"]["error"]
    assert "get_policy, get_claim_history, calculate_payout" in error
    assert "check_flags" not in error
