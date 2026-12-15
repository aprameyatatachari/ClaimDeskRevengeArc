"""A scripted chat model so agent tests are deterministic and never call the network."""

from __future__ import annotations

import copy
import json
from typing import Any

from fastapi.testclient import TestClient

from app.features.agents import get_chat_model
from app.features.agents.llm import Message, ToolSchema


class ScriptedModel:
    """Replies with the queued messages in order and records every request."""

    def __init__(self, *replies: Message) -> None:
        self._replies = list(replies)
        self.requests: list[list[Message]] = []
        self.tool_names: list[list[str]] = []
        self.tools: list[list[ToolSchema]] = []

    def complete(self, messages: list[Message], tools: list[ToolSchema]) -> Message:
        self.requests.append(copy.deepcopy(messages))
        self.tool_names.append([tool["function"]["name"] for tool in tools])
        self.tools.append(copy.deepcopy(tools))
        if not self._replies:
            raise AssertionError("the model was called more times than scripted")
        return self._replies.pop(0)


def calls(*tool_calls: tuple[str, dict[str, Any]]) -> Message:
    """An assistant message asking for one or more tools, with a provider-specific extra field."""
    return {
        "role": "assistant",
        "content": None,
        "tool_calls": [
            {
                "id": f"call-{index}-{name}",
                "type": "function",
                "function": {"name": name, "arguments": json.dumps(arguments)},
                "extra_content": {"google": {"thought_signature": f"sig-{name}"}},
            }
            for index, (name, arguments) in enumerate(tool_calls)
        ],
    }


def says(text: str) -> Message:
    return {"role": "assistant", "content": text}


def use_model(client: TestClient, model: ScriptedModel) -> None:
    """Make the app under test use ``model`` for every agent call."""
    app: Any = client.app
    app.dependency_overrides[get_chat_model] = lambda: model


def tool_results(request: list[Message]) -> list[dict[str, Any]]:
    """The tool results the model was shown in one request, decoded."""
    return [json.loads(message["content"]) for message in request if message["role"] == "tool"]
