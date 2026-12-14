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
