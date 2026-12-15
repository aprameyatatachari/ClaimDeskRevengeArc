"""The agent loop: tools run on request, errors go back to the model, loops are capped."""

from __future__ import annotations

from typing import Any

from app.features.agents.loop import OUT_OF_STEPS_REPLY, Tool, ToolInputError, run_agent
from tests.agents.fakes import ScriptedModel, calls, says, tool_results

SYSTEM = {"role": "system", "content": "Be helpful."}
QUESTION = {"role": "user", "content": "What is 2 + 3?"}


def add_tool() -> Tool:
    def add(arguments: dict[str, Any]) -> dict[str, Any]:
        if not isinstance(arguments.get("a"), int):
            raise ToolInputError("a must be a number")
        return {"sum": arguments["a"] + arguments["b"]}

    schema = {"type": "object", "properties": {"a": {"type": "integer"}}}
    return Tool("add", "Add two numbers.", schema, add)


def test_a_reply_without_tool_calls_ends_the_turn() -> None:
    model = ScriptedModel(says("Five."))

    turn = run_agent(model, [SYSTEM, QUESTION], [add_tool()])

    assert turn.reply == "Five."
    assert turn.tool_calls == []
    assert model.tool_names == [["add"]]


def test_a_tool_result_is_sent_back_under_the_calls_id() -> None:
    model = ScriptedModel(calls(("add", {"a": 2, "b": 3})), says("It's 5."))

    turn = run_agent(model, [SYSTEM, QUESTION], [add_tool()])

    second_request = model.requests[1]
    assert tool_results(second_request) == [{"sum": 5}]
    assert second_request[-1]["tool_call_id"] == "call-0-add"
    assert [(call.name, call.ok) for call in turn.tool_calls] == [("add", True)]
    assert turn.reply == "It's 5."


def test_the_assistant_message_is_kept_unchanged_for_its_signature() -> None:
    model = ScriptedModel(calls(("add", {"a": 2, "b": 3})), says("5"))

    run_agent(model, [SYSTEM, QUESTION], [add_tool()])

    echoed = model.requests[1][2]["tool_calls"][0]
    assert echoed["extra_content"] == {"google": {"thought_signature": "sig-add"}}


def test_a_tool_error_goes_back_to_the_model_instead_of_failing() -> None:
    model = ScriptedModel(calls(("add", {"a": "two", "b": 3})), says("Sorry, I need a number."))

    turn = run_agent(model, [SYSTEM, QUESTION], [add_tool()])

    assert tool_results(model.requests[1]) == [{"error": "a must be a number"}]
    assert turn.tool_calls[0].ok is False


def test_an_unknown_tool_is_reported_to_the_model() -> None:
    model = ScriptedModel(calls(("delete_everything", {})), says("I can't do that."))

    turn = run_agent(model, [SYSTEM, QUESTION], [add_tool()])

    assert "no tool called" in turn.tool_calls[0].result["error"]


def test_arguments_that_are_not_json_are_reported_to_the_model() -> None:
    broken = calls(("add", {}))
    broken["tool_calls"][0]["function"]["arguments"] = "{not json"
    model = ScriptedModel(broken, says("Let me try again."))

    turn = run_agent(model, [SYSTEM, QUESTION], [add_tool()])

    assert turn.tool_calls[0].result == {"error": "The arguments weren't valid JSON."}


def test_the_loop_stops_after_the_round_limit() -> None:
    model = ScriptedModel(*[calls(("add", {"a": 1, "b": 1})) for _ in range(3)])

    turn = run_agent(model, [SYSTEM, QUESTION], [add_tool()], max_rounds=3)

    assert turn.reply == OUT_OF_STEPS_REPLY
    assert len(turn.tool_calls) == 3
