"""Level 3B: the claims reviewer copilot for ops.

It investigates a claim in review through read-only tools, then proposes a decision
with reasons, clause references and a draft customer message. It never changes a
claim: a person applies, edits or dismisses the proposal from the ops desk.
"""

from __future__ import annotations

import sqlite3
from datetime import datetime
from typing import Any

from app.features.agents import conversations
from app.features.agents.conversations import Conversation
from app.features.agents.llm import ChatModel, Message
from app.features.agents.loop import AgentTurn, run_agent
from app.features.agents.reviewer_tools import ReviewTools
from app.features.claims import repository
from app.features.claims.activity import EventInput, record_event
from app.features.engine import ClaimStatus, format_inr
from app.shared.database import transaction
from app.shared.errors import ConflictError, InvalidInputError, NotFoundError

AGENT = "reviewer"
OWNER = "ops"
ACTOR = "copilot"
OUTCOMES = frozenset({"applied", "edited", "dismissed"})
REVIEWABLE_STATUSES = frozenset({ClaimStatus.MANUAL_REVIEW, ClaimStatus.SENIOR_REVIEW})

SYSTEM_PROMPT = """You are the claims reviewer copilot at ClaimDesk, a motor own-damage insurer.
A human claims reviewer asked you to review claim {claim_id}, which is in {status}.

How to work:
- Use the tools to investigate. Look at the claim, the policy, the claim history on the
  policy, the payout calculation, the engine's flags and rule trace, and the rules text.
- Every fact you state must come from a tool result. Never guess amounts, dates, documents
  or rules. If something you need isn't in the tools, say what is missing.
- Cite rule clauses by their ids from the rules text (for example M-6, B2, R5, D3.2).
- When you have enough to recommend, call submit_recommendation exactly once. Choose
  from the decisions it allows. If the evidence is unclear or the risk is high, choose
  REQUEST_DOCUMENTS or ESCALATE_TO_SENIOR rather than approving or rejecting.
- You only recommend. A person decides. Never say the claim has been approved, rejected
  or changed.
- After submitting, reply to the reviewer in 3 to 6 short sentences: your recommendation,
  the main reasons with clause ids, and anything they should check themselves.
- Amounts are whole Indian rupees. Write them like ₹12,345.
- Write plain text, because the chat shows text exactly as written: no Markdown, no
  asterisks, no tables, no headings. Use short paragraphs and lists numbered "1.".
- The customer message you draft must be plain, calm English with no internal status
  names, flags or rule ids.
"""


def _recommendation_note(recommendation: dict[str, Any]) -> str:
    summary = f"Copilot recommends {recommendation['status']}"
    if recommendation["approved_amount_inr"]:
        summary += f" for {format_inr(recommendation['approved_amount_inr'])}"
    refs = ", ".join(recommendation["clause_refs"])
    return f"{summary}{f' ({refs})' if refs else ''}. Waiting for a person to decide."


def _store_turn(
    connection: sqlite3.Connection,
    conversation: Conversation,
    turn: AgentTurn,
    recommendation: dict[str, Any] | None,
    now: datetime,
) -> Conversation:
    tool_calls = conversation.tool_calls + [call.to_dict() for call in turn.tool_calls]
    result = dict(conversation.result or {})
    if recommendation is not None:
        result.update(recommendation=recommendation, outcome=None)
    conversations.save_conversation(
        connection,
        conversation,
        messages=turn.messages,
        tool_calls=tool_calls,
        result=result or None,
        claim_id=conversation.claim_id,
        now=now,
    )
    if recommendation is not None and conversation.claim_id:
        record_event(
            connection,
            conversation.claim_id,
            now,
            EventInput(
                actor=ACTOR,
                event_type="COPILOT_RECOMMENDED",
                internal_note=_recommendation_note(recommendation),
            ),
        )
    return conversations.get_conversation(
        connection, conversation.conversation_id, agent=AGENT, owner=OWNER
    )


def start_review(
    connection: sqlite3.Connection,
    model: ChatModel,
    claim_id: str,
    *,
    instruction: str | None,
    now: datetime,
) -> Conversation:
    """Review a claim in MANUAL_REVIEW or SENIOR_REVIEW and store the proposal.

    Raises:
        NotFoundError: unknown claim.
        ConflictError: the claim isn't in a review status.
        ModelCallError: the model could not be reached.
    """
    record = repository.get_claim(connection, claim_id)
    if record is None:
        raise NotFoundError(f"Claim {claim_id} was not found.")
    if record.status not in REVIEWABLE_STATUSES:
        raise ConflictError(
            f"The copilot reviews claims in MANUAL_REVIEW or SENIOR_REVIEW; "
            f"{claim_id} is {record.status.value}."
        )
    request = f"Review claim {record.claim_id} and tell me what to do."
    if instruction:
        request += f"\nReviewer's note: {instruction}"
    messages: list[Message] = [
        {
            "role": "system",
            "content": SYSTEM_PROMPT.format(claim_id=record.claim_id, status=record.status.value),
        },
        {"role": "user", "content": request},
    ]
    tools = ReviewTools(connection, record, now)
    turn = run_agent(model, messages, tools.tools())
    with transaction(connection):
        conversation = conversations.create_conversation(
            connection, agent=AGENT, owner=OWNER, claim_id=record.claim_id, now=now
        )
        return _store_turn(connection, conversation, turn, tools.recommendation, now)


def continue_review(
    connection: sqlite3.Connection,
    model: ChatModel,
    conversation_id: str,
    *,
    message: str,
    now: datetime,
) -> Conversation:
    """Ask the copilot a follow-up about a review it already did.

    A recommendation already submitted can't be replaced in the same review; start a
    new review for a fresh proposal.
    """
    conversation = conversations.get_conversation(
        connection, conversation_id, agent=AGENT, owner=OWNER
    )
    record = repository.get_claim(connection, conversation.claim_id or "")
    if record is None:
        raise NotFoundError("The claim for this review no longer exists.")
    tools = ReviewTools(connection, record, now)
    if conversation.result and conversation.result.get("recommendation"):
        tools.recommendation = conversation.result["recommendation"]
    already = tools.recommendation
    history = [*conversation.messages, {"role": "user", "content": message}]
    turn = run_agent(model, history, tools.tools())
    fresh = tools.recommendation if tools.recommendation is not already else None
    with transaction(connection):
        return _store_turn(connection, conversation, turn, fresh, now)


def record_outcome(
    connection: sqlite3.Connection, conversation_id: str, outcome: str, now: datetime
) -> Conversation:
    """Record what the person did with the recommendation: applied, edited or dismissed.

    Call inside a transaction.

    Raises:
        InvalidInputError: an unknown outcome.
        ConflictError: there is no recommendation, or it already has an outcome.
    """
    if outcome not in OUTCOMES:
        raise InvalidInputError(f"outcome must be one of {sorted(OUTCOMES)}.")
    conversation = conversations.get_conversation(
        connection, conversation_id, agent=AGENT, owner=OWNER
    )
    result = dict(conversation.result or {})
    if not result.get("recommendation"):
        raise ConflictError("This review has no recommendation to act on.")
    if result.get("outcome"):
        raise ConflictError(f"This recommendation was already {result['outcome']}.")
    result["outcome"] = outcome
    conversations.save_conversation(
        connection,
        conversation,
        messages=conversation.messages,
        tool_calls=conversation.tool_calls,
        result=result,
        claim_id=conversation.claim_id,
        now=now,
    )
    if conversation.claim_id:
        record_event(
            connection,
            conversation.claim_id,
            now,
            EventInput(
                actor="ops",
                event_type="COPILOT_OUTCOME",
                internal_note=f"The reviewer {outcome} the copilot's recommendation.",
            ),
        )
    return conversations.get_conversation(connection, conversation_id, agent=AGENT, owner=OWNER)
