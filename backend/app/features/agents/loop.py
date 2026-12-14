"""The agent loop: the model asks for tools, we run them, until it answers in words.

The model can act only through the tools it is given. Every call is recorded so the
UI can show what the agent looked at and did.
"""

from __future__ import annotations

import json
import logging
from collections.abc import Callable
from dataclasses import asdict, dataclass
from typing import Any

from app.features.agents.llm import ChatModel, Message, ToolSchema
from app.shared.errors import DomainError

logger = logging.getLogger("claimdesk.agents")

# Enough for a careful review (about six lookups plus a proposal), and a hard stop for loops.
MAX_TOOL_ROUNDS = 12
OUT_OF_STEPS_REPLY = (
    "I couldn't finish this in a reasonable number of steps, so I've stopped. "
    "Please take it from here, or ask me again more specifically."
)

ToolHandler = Callable[[dict[str, Any]], dict[str, Any]]


class ToolInputError(Exception):
    """The model called a tool with arguments it should fix. The message goes back to it."""


@dataclass(frozen=True)
class Tool:
    """A function the model may call. ``parameters`` is a JSON Schema object."""

    name: str
    description: str
    parameters: dict[str, Any]
    handler: ToolHandler

    def schema(self) -> ToolSchema:
        return {
            "type": "function",
            "function": {
                "name": self.name,
                "description": self.description,
                "parameters": self.parameters,
            },
        }


@dataclass(frozen=True)
class ToolCallRecord:
    """One tool call as shown in the UI: what was asked, what came back, and whether it worked."""

    name: str
    arguments: dict[str, Any]
    result: dict[str, Any]
    ok: bool

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True)
class AgentTurn:
    """The conversation after this turn, the tools called during it, and the final reply."""

    messages: list[Message]
    tool_calls: list[ToolCallRecord]
    reply: str


def _parse_arguments(raw: Any) -> dict[str, Any]:
    if isinstance(raw, dict):
        return raw
    if not raw:
        return {}
    try:
        parsed = json.loads(raw)
    except (TypeError, json.JSONDecodeError) as error:
        raise ToolInputError("The arguments weren't valid JSON.") from error
    if not isinstance(parsed, dict):
        raise ToolInputError("The arguments must be a JSON object.")
    return parsed


def _run_tool(tools: dict[str, Tool], call: dict[str, Any]) -> ToolCallRecord:
    function = call.get("function") or {}
    name = str(function.get("name", ""))
    arguments: dict[str, Any] = {}
    try:
        arguments = _parse_arguments(function.get("arguments"))
        tool = tools.get(name)
        if tool is None:
            raise ToolInputError(f"There is no tool called {name!r}.")
        result = tool.handler(arguments)
    except (ToolInputError, DomainError) as error:
        logger.info("Agent tool %s refused: %s", name, type(error).__name__)
        return ToolCallRecord(name, arguments, {"error": str(error)}, ok=False)
    logger.info("Agent tool %s ran", name)
    return ToolCallRecord(name, arguments, result, ok=True)


def run_agent(
    model: ChatModel,
    messages: list[Message],
    tools: list[Tool],
    *,
    max_rounds: int = MAX_TOOL_ROUNDS,
) -> AgentTurn:
    """Run the model until it replies without asking for a tool.

    Tool errors are returned to the model so it can correct itself or explain the
    problem; they never end the turn. Model failures propagate as ``ModelCallError``.
    """
    history = list(messages)
    by_name = {tool.name: tool for tool in tools}
    schemas = [tool.schema() for tool in tools]
    log: list[ToolCallRecord] = []
    for _ in range(max_rounds):
        reply = model.complete(history, schemas)
        history.append(reply)
        calls = reply.get("tool_calls") or []
        if not calls:
            return AgentTurn(history, log, str(reply.get("content") or "").strip())
        for call in calls:
            record = _run_tool(by_name, call)
            log.append(record)
            history.append(
                {
                    "role": "tool",
                    "tool_call_id": call.get("id", ""),
                    "name": record.name,
                    "content": json.dumps(record.result, default=str),
                }
            )
    history.append({"role": "assistant", "content": OUT_OF_STEPS_REPLY})
    return AgentTurn(history, log, OUT_OF_STEPS_REPLY)
