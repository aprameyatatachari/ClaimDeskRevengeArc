"""Stored agent conversations: the full message history plus the tool call log."""

from __future__ import annotations

import json
import sqlite3
import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from app.features.agents.llm import Message
from app.shared.clock import from_iso, to_iso
from app.shared.errors import NotFoundError


@dataclass(frozen=True)
class Conversation:
    """One agent conversation.

    Attributes:
        agent: ``reviewer`` (ops copilot) or ``filing`` (customer assistant).
        owner: ``ops`` for the reviewer, or the customer's policy number.
        messages: the history sent to the model, including system and tool messages.
        tool_calls: every tool call so far, in order, as shown in the UI.
        result: the agent's structured output (a recommendation, a filed claim id).
    """

    conversation_id: str
    agent: str
    owner: str
    claim_id: str | None
    messages: list[Message]
    tool_calls: list[dict[str, Any]]
    result: dict[str, Any] | None
    created_at: datetime
    updated_at: datetime


def _from_row(row: sqlite3.Row) -> Conversation:
    created, updated = from_iso(row["created_at"]), from_iso(row["updated_at"])
    if created is None or updated is None:
        raise LookupError(f"conversation {row['conversation_id']} has no timestamps")
    return Conversation(
        conversation_id=row["conversation_id"],
        agent=row["agent"],
        owner=row["owner"],
        claim_id=row["claim_id"],
        messages=json.loads(row["messages"]),
        tool_calls=json.loads(row["tool_calls"]),
        result=json.loads(row["result"]) if row["result"] else None,
        created_at=created,
        updated_at=updated,
    )


def get_conversation(
    connection: sqlite3.Connection, conversation_id: str, *, agent: str, owner: str
) -> Conversation:
    """Load a conversation only for the agent and owner it belongs to.

    Raises:
        NotFoundError: unknown id, or one that belongs to someone else (never say which).
    """
    row = connection.execute(
        "SELECT * FROM agent_conversations WHERE conversation_id = ? AND agent = ? AND owner = ?",
        (conversation_id, agent, owner),
    ).fetchone()
    if row is None:
        raise NotFoundError("That conversation was not found. Start a new one.")
    return _from_row(row)


def list_claim_conversations(
    connection: sqlite3.Connection, claim_id: str, agent: str
) -> list[Conversation]:
    """Every conversation an agent had about a claim, newest first."""
    rows = connection.execute(
        "SELECT * FROM agent_conversations WHERE claim_id = ? AND agent = ? "
        "ORDER BY updated_at DESC, rowid DESC",
        (claim_id, agent),
    ).fetchall()
    return [_from_row(row) for row in rows]


def create_conversation(
    connection: sqlite3.Connection,
    *,
    agent: str,
    owner: str,
    claim_id: str | None,
    now: datetime,
) -> Conversation:
    """Start an empty conversation. Call inside a transaction."""
    conversation = Conversation(
        conversation_id=uuid.uuid4().hex,
        agent=agent,
        owner=owner,
        claim_id=claim_id,
        messages=[],
        tool_calls=[],
        result=None,
        created_at=now,
        updated_at=now,
    )
    connection.execute(
        "INSERT INTO agent_conversations (conversation_id, agent, owner, claim_id, messages, "
        "tool_calls, result, created_at, updated_at) VALUES (?, ?, ?, ?, '[]', '[]', NULL, ?, ?)",
        (
            conversation.conversation_id,
            agent,
            owner,
            claim_id,
            to_iso(now),
            to_iso(now),
        ),
    )
    return conversation


def save_conversation(
    connection: sqlite3.Connection,
    conversation: Conversation,
    *,
    messages: list[Message],
    tool_calls: list[dict[str, Any]],
    result: dict[str, Any] | None,
    claim_id: str | None,
    now: datetime,
) -> None:
    """Store the conversation after a turn. Call inside a transaction."""
    connection.execute(
        "UPDATE agent_conversations SET messages = ?, tool_calls = ?, result = ?, claim_id = ?, "
        "updated_at = ? WHERE conversation_id = ?",
        (
            json.dumps(messages, default=str),
            json.dumps(tool_calls, default=str),
            json.dumps(result, default=str) if result is not None else None,
            claim_id,
            to_iso(now),
            conversation.conversation_id,
        ),
    )
