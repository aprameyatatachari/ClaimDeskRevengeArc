"""The OpenAI-compatible model client, against a mock transport."""

from __future__ import annotations

import dataclasses
import json
from pathlib import Path
from typing import Any

import httpx
import pytest

from app.config.settings import Settings
from app.features.agents.llm import AgentUnavailableError, ModelCallError, OpenAICompatibleModel
from tests.conftest import make_settings

TOOLS = [{"type": "function", "function": {"name": "noop", "parameters": {"type": "object"}}}]


def configured(tmp_path: Path, **overrides: Any) -> Settings:
    values: dict[str, Any] = {
        "llm_api_key": "test-key",
        "llm_base_url": "https://llm.test/v1/",
        "llm_model": "test-model",
    }
    return dataclasses.replace(make_settings(tmp_path / "db.sqlite3"), **(values | overrides))


def test_sends_the_model_tools_and_key_and_returns_the_message_unchanged(
    tmp_path: Path,
) -> None:
    seen: list[httpx.Request] = []
    message = {
        "role": "assistant",
        "content": None,
        "tool_calls": [{"id": "1", "extra_content": {"google": {"thought_signature": "s"}}}],
    }

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json={"choices": [{"message": message}]})

    model = OpenAICompatibleModel(configured(tmp_path), httpx.MockTransport(handler))
    reply = model.complete([{"role": "user", "content": "hi"}], TOOLS)

    assert reply == message
    assert str(seen[0].url) == "https://llm.test/v1/chat/completions"
    assert seen[0].headers["Authorization"] == "Bearer test-key"
    body = json.loads(seen[0].content)
    assert body["model"] == "test-model"
    assert body["tools"] == TOOLS


def test_an_error_status_becomes_a_model_call_error(tmp_path: Path) -> None:
    transport = httpx.MockTransport(lambda _: httpx.Response(500, json={"error": "boom"}))
    model = OpenAICompatibleModel(configured(tmp_path), transport)

    with pytest.raises(ModelCallError, match="HTTP 500"):
        model.complete([{"role": "user", "content": "hi"}], [])


def test_a_reply_without_a_message_becomes_a_model_call_error(tmp_path: Path) -> None:
    transport = httpx.MockTransport(lambda _: httpx.Response(200, json={"choices": []}))
    model = OpenAICompatibleModel(configured(tmp_path), transport)

    with pytest.raises(ModelCallError, match="empty reply"):
        model.complete([{"role": "user", "content": "hi"}], [])


def test_without_a_key_the_agents_are_unavailable(tmp_path: Path) -> None:
    with pytest.raises(AgentUnavailableError):
        OpenAICompatibleModel(configured(tmp_path, llm_api_key=None))


def respond_in_turn(*responses: httpx.Response) -> tuple[httpx.MockTransport, list[int]]:
    """A transport that answers with each response in order, counting the calls."""
    calls: list[int] = []

    def handler(_: httpx.Request) -> httpx.Response:
        calls.append(1)
        return responses[len(calls) - 1]

    return httpx.MockTransport(handler), calls


def ok_reply() -> httpx.Response:
    return httpx.Response(
        200, json={"choices": [{"message": {"role": "assistant", "content": "hi"}}]}
    )


def test_a_busy_model_is_retried_and_then_answers(tmp_path: Path) -> None:
    transport, calls = respond_in_turn(httpx.Response(503, json={}), ok_reply())
    waits: list[float] = []
    model = OpenAICompatibleModel(configured(tmp_path), transport, sleep=waits.append)

    reply = model.complete([{"role": "user", "content": "hi"}], [])

    assert reply["content"] == "hi"
    assert len(calls) == 2
    assert waits == [2]


def test_a_model_that_stays_busy_gives_up_with_a_plain_message(tmp_path: Path) -> None:
    busy = httpx.Response(503, json={"error": {"message": "The model is overloaded."}})
    transport, calls = respond_in_turn(busy, busy, busy)
    model = OpenAICompatibleModel(configured(tmp_path), transport, sleep=lambda _: None)

    with pytest.raises(ModelCallError, match="busy right now"):
        model.complete([{"role": "user", "content": "hi"}], [])
    assert len(calls) == 3


def test_a_rejected_request_is_not_retried(tmp_path: Path) -> None:
    transport, calls = respond_in_turn(httpx.Response(400, json={"error": {"message": "bad"}}))
    model = OpenAICompatibleModel(configured(tmp_path), transport, sleep=lambda _: None)

    with pytest.raises(ModelCallError, match="HTTP 400"):
        model.complete([{"role": "user", "content": "hi"}], [])
    assert len(calls) == 1


def test_logs_the_providers_reason(tmp_path: Path, caplog: pytest.LogCaptureFixture) -> None:
    body = [{"error": {"message": "API key not valid."}}]
    transport, _ = respond_in_turn(httpx.Response(400, json=body))
    model = OpenAICompatibleModel(configured(tmp_path), transport, sleep=lambda _: None)

    with pytest.raises(ModelCallError):
        model.complete([{"role": "user", "content": "hi"}], [])

    assert "API key not valid." in caplog.text
    assert "test-key" not in caplog.text


def test_sends_the_reasoning_effort_when_set(tmp_path: Path) -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return ok_reply()

    for effort in ("low", None):
        settings = configured(tmp_path, llm_reasoning_effort=effort)
        OpenAICompatibleModel(settings, httpx.MockTransport(handler)).complete([], [])

    assert json.loads(seen[0].content)["reasoning_effort"] == "low"
    assert "reasoning_effort" not in json.loads(seen[1].content)


def test_waits_as_long_as_the_provider_asks_before_retrying(tmp_path: Path) -> None:
    limited = httpx.Response(429, headers={"retry-after": "17"}, json={})
    transport, _ = respond_in_turn(limited, ok_reply())
    waits: list[float] = []
    model = OpenAICompatibleModel(configured(tmp_path), transport, sleep=waits.append)

    model.complete([{"role": "user", "content": "hi"}], [])

    assert waits == [17]


def test_caps_a_long_retry_after(tmp_path: Path) -> None:
    limited = httpx.Response(429, headers={"retry-after": "600"}, json={})
    transport, _ = respond_in_turn(limited, ok_reply())
    waits: list[float] = []
    model = OpenAICompatibleModel(configured(tmp_path), transport, sleep=waits.append)

    model.complete([{"role": "user", "content": "hi"}], [])

    assert waits == [30]


def test_a_malformed_tool_call_is_retried(tmp_path: Path) -> None:
    # Groq rejects a tool call that breaks the schema and recommends simply trying again.
    rejected = httpx.Response(
        400,
        json={
            "error": {
                "message": "Tool call validation failed",
                "code": "tool_use_failed",
                "failed_generation": "{}",
            }
        },
    )
    transport, calls = respond_in_turn(rejected, ok_reply())
    model = OpenAICompatibleModel(configured(tmp_path), transport, sleep=lambda _: None)

    reply = model.complete([{"role": "user", "content": "hi"}], TOOLS)

    assert reply["content"] == "hi"
    assert len(calls) == 2


def test_asks_the_vision_model_for_json_about_the_images(tmp_path: Path) -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return ok_reply()

    settings = configured(tmp_path, llm_vision_model="test-vision")
    model = OpenAICompatibleModel(settings, httpx.MockTransport(handler))

    assert model.answer_in_json("What is this?", ["data:image/jpeg;base64,eA=="]) == "hi"

    body = json.loads(seen[0].content)
    assert body["model"] == "test-vision"
    assert body["response_format"] == {"type": "json_object"}
    assert body["messages"][0]["content"] == [
        {"type": "text", "text": "What is this?"},
        {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64,eA=="}},
    ]


def test_a_busy_vision_model_fails_at_once(tmp_path: Path) -> None:
    transport, calls = respond_in_turn(httpx.Response(503, json={}))
    settings = configured(tmp_path, llm_vision_model="test-vision")

    with pytest.raises(ModelCallError, match="busy right now"):
        OpenAICompatibleModel(settings, transport).answer_in_json("Read this.", [])
    assert len(calls) == 1


def test_photos_cannot_be_read_without_a_vision_model(tmp_path: Path) -> None:
    with pytest.raises(AgentUnavailableError):
        OpenAICompatibleModel(configured(tmp_path)).answer_in_json("Read this.", [])
