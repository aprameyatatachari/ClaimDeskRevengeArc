"""Endpoints for the two agents: the ops reviewer copilot and the customer filing assistant."""

from __future__ import annotations

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, field_validator

from app.features.agents import conversations, filing_assistant, reviewer
from app.features.agents.conversations import Conversation
from app.features.agents.llm import Model
from app.features.auth.staff_session import current_staff
from app.features.customer_session.session import current_policy_no
from app.shared.clock import now_ist, to_iso
from app.shared.database import transaction
from app.shared.dependencies import AppSettings, Connection

MAX_MESSAGE_LENGTH = 2000

router = APIRouter(tags=["agents"])
PolicyNo = Annotated[str, Depends(current_policy_no)]
STAFF_ONLY = [Depends(current_staff)]


class _MessageText(BaseModel):
    @field_validator("message", check_fields=False)
    @classmethod
    def not_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("write a message")
        return stripped


class ReviewIn(BaseModel):
    instruction: Annotated[str, Field(max_length=MAX_MESSAGE_LENGTH)] | None = None


class FollowUpIn(_MessageText):
    message: Annotated[str, Field(min_length=1, max_length=MAX_MESSAGE_LENGTH)]


class OutcomeIn(BaseModel):
    outcome: Literal["applied", "edited", "dismissed"]


class AssistantMessageIn(_MessageText):
    conversation_id: Annotated[str, Field(max_length=64)] | None = None
    message: Annotated[str, Field(min_length=1, max_length=MAX_MESSAGE_LENGTH)]


def _transcript(conversation: Conversation) -> list[dict[str, str]]:
    """The words people and the agent said, without system prompts or raw tool traffic."""
    return [
        {"role": message["role"], "content": str(message["content"]).strip()}
        for message in conversation.messages
        if message.get("role") in ("user", "assistant")
        and str(message.get("content") or "").strip()
    ]


def _review_view(conversation: Conversation) -> dict[str, Any]:
    result = conversation.result or {}
    return {
        "conversation_id": conversation.conversation_id,
        "claim_id": conversation.claim_id,
        "recommendation": result.get("recommendation"),
        "outcome": result.get("outcome"),
        "transcript": _transcript(conversation),
        "tool_calls": conversation.tool_calls,
        "updated_at": to_iso(conversation.updated_at),
    }


@router.get("/api/agents/status")
def agents_status(settings: AppSettings) -> dict[str, Any]:
    """Which AI features are switched on, so both apps can hide or replace the others."""
    enabled = bool(settings.llm_api_key)
    return {
        "enabled": enabled,
        "model": settings.llm_model if enabled else None,
        "reads_quotes": settings.can_read_quotes,
    }


@router.get("/api/ops/claims/{claim_id}/copilot", dependencies=STAFF_ONLY)
def read_latest_review(claim_id: str, connection: Connection) -> dict[str, Any] | None:
    """The latest copilot review of a claim, or null if there is none."""
    found = conversations.list_claim_conversations(connection, claim_id, reviewer.AGENT)
    return _review_view(found[0]) if found else None


@router.post("/api/ops/claims/{claim_id}/copilot", dependencies=STAFF_ONLY)
def review_claim(
    claim_id: str, body: ReviewIn, connection: Connection, model: Model
) -> dict[str, Any]:
    """Ask the copilot to review a claim in MANUAL_REVIEW or SENIOR_REVIEW.

    It proposes a decision; nothing about the claim changes until a person acts.
    """
    instruction = body.instruction.strip() if body.instruction else None
    conversation = reviewer.start_review(
        connection, model, claim_id, instruction=instruction, now=now_ist()
    )
    return _review_view(conversation)


@router.post("/api/ops/copilot/{conversation_id}/messages", dependencies=STAFF_ONLY)
def ask_follow_up(
    conversation_id: str, body: FollowUpIn, connection: Connection, model: Model
) -> dict[str, Any]:
    """Ask the copilot a follow-up question about its review."""
    conversation = reviewer.continue_review(
        connection, model, conversation_id, message=body.message, now=now_ist()
    )
    return _review_view(conversation)


@router.post("/api/ops/copilot/{conversation_id}/outcome", dependencies=STAFF_ONLY)
def record_review_outcome(
    conversation_id: str, body: OutcomeIn, connection: Connection
) -> dict[str, Any]:
    """Say whether the reviewer applied, edited or dismissed the recommendation."""
    with transaction(connection):
        conversation = reviewer.record_outcome(connection, conversation_id, body.outcome, now_ist())
    return _review_view(conversation)


@router.post("/api/customer/assistant/messages")
def message_assistant(
    body: AssistantMessageIn, policy_no: PolicyNo, connection: Connection, model: Model
) -> dict[str, Any]:
    """Send a message to the filing assistant. Omit conversation_id to start a new chat."""
    conversation, turn = filing_assistant.chat(
        connection,
        model,
        policy_no,
        conversation_id=body.conversation_id,
        message=body.message,
        now=now_ist(),
    )
    return {
        "conversation_id": conversation.conversation_id,
        "reply": turn.reply,
        "tool_calls": [call.to_dict() for call in turn.tool_calls],
        "filed_claim_id": (conversation.result or {}).get("filed_claim_id"),
    }
