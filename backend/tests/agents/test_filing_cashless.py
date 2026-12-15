"""The filing assistant when there's no repair estimate, and at cashless garages."""

from __future__ import annotations

from fastapi.testclient import TestClient

from tests.agents.fakes import ScriptedModel, calls, says, tool_results, use_model
from tests.agents.test_filing_assistant import NEHA, SNEHA, YESTERDAY, bumper_claim, send
from tests.conftest import sign_in


def estimate_result(client: TestClient, arguments: dict[str, object]) -> dict[str, object]:
    model = ScriptedModel(calls(("estimate_payout", arguments)), says("Noted."))
    use_model(client, model)
    send(client, "My windshield cracked")
    [result] = tool_results(model.requests[1])
    return result


def test_no_estimate_means_the_payout_is_pending_not_zero(client: TestClient) -> None:
    sign_in(client, *SNEHA)

    result = estimate_result(client, {"claim_type": "glass", "incident_date": YESTERDAY})

    assert result["payout_pending"] is True
    assert "payout" not in result
    assert result["claiming_costs_more_than_ncb"] is False
    assert "repair estimate" in str(result["note"])


def test_no_estimate_at_a_cashless_garage_waits_for_the_garage(client: TestClient) -> None:
    sign_in(client, *NEHA)

    result = estimate_result(
        client, {"claim_type": "accident", "incident_date": YESTERDAY, "garage_id": "G-01"}
    )

    assert result["payout_pending"] is True
    assert result["cashless"] is True
    assert "partner garage" in str(result["note"])


def test_an_estimate_still_gives_a_payout(client: TestClient) -> None:
    sign_in(client, *SNEHA)
    windshield = [{"item": "Windshield", "part_type": "glass", "amount_inr": 3500}]

    result = estimate_result(
        client, {"claim_type": "glass", "incident_date": YESTERDAY, "estimate": windshield}
    )

    assert result["payout_pending"] is False
    assert "payout" in result


def test_filing_cashless_without_an_estimate_waits_for_the_garage(client: TestClient) -> None:
    sign_in(client, *NEHA)
    model = ScriptedModel(calls(("file_claim", bumper_claim(estimate=[]))), says("Filed."))
    use_model(client, model)

    body = send(client, "Yes, file it").json()

    result = body["tool_calls"][0]["result"]
    # Photos can't be sent in the chat; once they're uploaded the claim waits for the garage.
    assert result["still_needed"] == ["photos of the damage"]
    assert result["payout_pending"] is True
    assert "estimated_payable_inr" not in result
    assert "repair estimate from the garage" not in result["still_needed"]
    assert "quotation from our partner garage" in result["tell_the_customer"]


def test_the_prompt_asks_questions_the_app_can_show_one_at_a_time(client: TestClient) -> None:
    sign_in(client, *NEHA)
    model = ScriptedModel(says("Q: What happened?"))
    use_model(client, model)

    send(client, "Hi")

    system_prompt = model.requests[0][0]["content"]
    assert 'starting with "Q: "' in system_prompt
    assert "cashless" in system_prompt
    assert "offer only the garages listed above" in system_prompt


def test_the_prompt_knows_the_garages_so_it_never_asks_cashless_customers_for_an_estimate(
    client: TestClient,
) -> None:
    sign_in(client, *NEHA)
    model = ScriptedModel(says("Q: What happened?"))
    use_model(client, model)

    send(client, "Hi")

    system_prompt = model.requests[0][0]["content"]
    assert "Silk Board Motors (G-01, cashless)" in system_prompt
    assert "Hebbal Car Clinic (G-02, not cashless)" in system_prompt
    assert "Never ask about the estimate or the documents in the same message" in system_prompt
    assert "glass: registration certificate (RC)" in system_prompt


def file_through_chat(client: TestClient, **overrides: object) -> dict[str, object]:
    model = ScriptedModel(calls(("file_claim", bumper_claim(**overrides))), says("Filed."))
    use_model(client, model)
    claim_id = send(client, "Yes, file it").json()["filed_claim_id"]
    claim: dict[str, object] = client.get(f"/api/customer/claims/{claim_id}").json()
    return claim


def test_estimate_lines_count_as_the_estimate_document(client: TestClient) -> None:
    sign_in(client, *NEHA)

    claim = file_through_chat(client, garage_id="G-02")

    documents = claim["documents"]
    assert isinstance(documents, dict)
    assert "REPAIR_ESTIMATE" in documents["submitted"]


def test_a_cashless_claim_never_records_a_customer_estimate(client: TestClient) -> None:
    sign_in(client, *NEHA)

    claim = file_through_chat(
        client, estimate=[], documents_submitted=["RC", "DRIVING_LICENCE", "REPAIR_ESTIMATE"]
    )

    documents = claim["documents"]
    assert isinstance(documents, dict)
    assert "REPAIR_ESTIMATE" not in documents["submitted"]
    assert claim["payout_pending"] is True


def test_the_prompt_never_lists_the_estimate_as_a_document_to_ask_for(
    client: TestClient,
) -> None:
    sign_in(client, *NEHA)
    model = ScriptedModel(says("Q: What happened?"))
    use_model(client, model)

    send(client, "Hi")

    prompt = model.requests[0][0]["content"]
    documents_line = prompt.split("not a document question):\n")[1].split("\n")[0]
    assert documents_line.startswith("accident: registration certificate (RC), driving licence")
    assert "estimate" not in documents_line
