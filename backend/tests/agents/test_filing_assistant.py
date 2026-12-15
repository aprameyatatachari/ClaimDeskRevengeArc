"""Level 3A filing assistant: asks, confirms, then files on the signed-in policy only."""

from __future__ import annotations

from datetime import timedelta
from typing import Any

from fastapi.testclient import TestClient

from app.shared.clock import now_ist
from tests.agents.fakes import ScriptedModel, calls, says, tool_results, use_model
from tests.conftest import sign_in

NEHA = ("MP-1006", "ka 03 lm 4321")
SNEHA = ("MP-1011", "GJ-01-WX-7788")
YESTERDAY = (now_ist() - timedelta(days=1)).date().isoformat()


def bumper_claim(**overrides: Any) -> dict[str, Any]:
    claim: dict[str, Any] = {
        "claim_type": "accident",
        "incident_date": YESTERDAY,
        "description": "Someone hit the rear bumper in the parking lot.",
        "cause": "hit_and_run",
        "garage_id": "G-01",
        "driver_had_valid_licence": True,
        "alcohol_involved": False,
        "commercial_use": False,
        "documents_submitted": ["RC", "DRIVING_LICENCE"],
        "estimate": [{"item": "Rear bumper", "part_type": "plastic", "amount_inr": 9000}],
        "customer_confirmed": True,
    }
    return claim | overrides


def send(client: TestClient, message: str, conversation_id: str | None = None) -> Any:
    return client.post(
        "/api/customer/assistant/messages",
        json={"message": message, "conversation_id": conversation_id},
    )


def test_the_assistant_needs_a_signed_in_customer(client: TestClient) -> None:
    use_model(client, ScriptedModel(says("Hi")))

    assert send(client, "Hello").status_code == 401


def test_the_prompt_knows_today_and_the_policy(client: TestClient) -> None:
    sign_in(client, *NEHA)
    model = ScriptedModel(says("Sorry to hear that. When did it happen?"))
    use_model(client, model)

    body = send(client, "Someone hit my car's rear bumper").json()

    system = model.requests[0][0]["content"]
    assert "MP-1006" in system
    assert now_ist().date().isoformat() in system
    assert body["reply"] == "Sorry to hear that. When did it happen?"
    assert body["filed_claim_id"] is None


def test_garages_and_policy_come_from_the_tools(client: TestClient) -> None:
    sign_in(client, *NEHA)
    model = ScriptedModel(calls(("get_my_policy", {}), ("list_garages", {})), says("Pick one."))
    use_model(client, model)

    body = send(client, "Which garages can I use?").json()

    policy, garages = tool_results(model.requests[1])
    assert policy["policy_no"] == "MP-1006"
    assert {garage["garage_id"] for garage in garages["garages"]} == {"G-01", "G-02"}
    assert [call["name"] for call in body["tool_calls"]] == ["get_my_policy", "list_garages"]


def test_garage_city_may_be_left_out_or_null(client: TestClient) -> None:
    # Groq checks tool arguments against the schema and rejects a null it doesn't allow.
    sign_in(client, *NEHA)
    model = ScriptedModel(calls(("list_garages", {"city": None})), says("Pick one."))
    use_model(client, model)

    send(client, "Which garages can I use?")

    (garages,) = tool_results(model.requests[1])
    assert garages["city"] == "bengaluru"
    city_schema = next(
        tool for tool in model.tools[0] if tool["function"]["name"] == "list_garages"
    )["function"]["parameters"]["properties"]["city"]
    assert "null" in city_schema["type"]


def test_it_will_not_file_before_the_customer_confirms(client: TestClient) -> None:
    sign_in(client, *NEHA)
    model = ScriptedModel(
        calls(("file_claim", bumper_claim(customer_confirmed=False))),
        says("Shall I file this?"),
    )
    use_model(client, model)
    before = len(client.get("/api/customer/claims").json())

    body = send(client, "File it").json()

    assert body["filed_claim_id"] is None
    assert "only after they say yes" in body["tool_calls"][0]["result"]["error"]
    assert len(client.get("/api/customer/claims").json()) == before


def test_a_confirmed_claim_is_filed_on_the_signed_in_policy(client: TestClient) -> None:
    sign_in(client, *NEHA)
    model = ScriptedModel(
        calls(("file_claim", bumper_claim())),
        says("Filed. Please upload photos on the claim page."),
    )
    use_model(client, model)

    body = send(client, "Yes, file it").json()

    claim_id = body["filed_claim_id"]
    assert claim_id
    filed = client.get(f"/api/customer/claims/{claim_id}").json()
    assert filed["policy_no"] == "MP-1006"
    assert "PHOTOS" in filed["documents"]["missing"]
    result = body["tool_calls"][0]["result"]
    assert result["claim_id"] == claim_id
    assert "PHOTOS" not in result["still_needed"]
    assert len(result["still_needed"]) == len(filed["documents"]["missing"])


def test_one_chat_files_one_claim(client: TestClient) -> None:
    sign_in(client, *NEHA)
    model = ScriptedModel(
        calls(("file_claim", bumper_claim())),
        says("Filed."),
        calls(("file_claim", bumper_claim())),
        says("That one is already filed."),
    )
    use_model(client, model)
    first = send(client, "Yes").json()

    second = send(client, "File it again", first["conversation_id"]).json()

    assert "already filed" in second["tool_calls"][0]["result"]["error"]
    assert second["filed_claim_id"] == first["filed_claim_id"]


def test_an_invalid_claim_is_explained_to_the_model(client: TestClient) -> None:
    sign_in(client, *NEHA)
    model = ScriptedModel(
        calls(("file_claim", bumper_claim(garage_id="G-99"))), says("That garage isn't right.")
    )
    use_model(client, model)

    body = send(client, "Yes").json()

    assert body["filed_claim_id"] is None
    assert "G-99" in body["tool_calls"][0]["result"]["error"]


def test_the_payout_estimate_flags_when_claiming_costs_more_than_the_ncb(
    client: TestClient,
) -> None:
    sign_in(client, *SNEHA)
    windshield = {
        "claim_type": "glass",
        "incident_date": YESTERDAY,
        "estimate": [{"item": "Windshield", "part_type": "glass", "amount_inr": 3500}],
    }
    model = ScriptedModel(calls(("estimate_payout", windshield)), says("It may not be worth it."))
    use_model(client, model)

    send(client, "My windshield cracked")

    [estimate] = tool_results(model.requests[1])
    assert estimate["claiming_costs_more_than_ncb"] is True


def test_another_customers_chat_cannot_be_continued(client: TestClient) -> None:
    sign_in(client, *NEHA)
    use_model(client, ScriptedModel(says("Hi Neha"), says("Hi again")))
    conversation_id = send(client, "Hello").json()["conversation_id"]

    sign_in(client, *SNEHA)

    assert send(client, "Hello", conversation_id).status_code == 404


def test_a_blank_message_is_rejected(client: TestClient) -> None:
    sign_in(client, *NEHA)
    use_model(client, ScriptedModel())

    assert send(client, "   ").status_code == 422
