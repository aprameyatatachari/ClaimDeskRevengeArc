"""Level 3A: the claim-filing assistant for customers.

The customer describes what happened in their own words. The assistant asks for what
is missing, shows a summary, and files the claim through the same service the claim
form uses, only after the customer confirms. Every tool is scoped to the signed-in
policy.
"""

from __future__ import annotations

import sqlite3
from datetime import datetime

from app.features.agents import conversations
from app.features.agents.conversations import Conversation
from app.features.agents.filing_tools import FilingTools
from app.features.agents.llm import ChatModel, Message
from app.features.agents.loop import AgentTurn, run_agent
from app.features.claims.messages import DOCUMENT_NAMES
from app.features.engine import REQUIRED_DOCUMENTS
from app.features.reference.repository import PolicyRecord, get_policy, list_active_garages
from app.shared.database import transaction
from app.shared.errors import ConflictError, UnauthorizedError

AGENT = "filing"
# A long chat is a sign the assistant is stuck; the customer can use the form instead.
MAX_CUSTOMER_MESSAGES = 30

SYSTEM_PROMPT = """You are ClaimDesk's claim-filing assistant for a motor insurance customer.
Today is {today}. The customer is signed in to policy {policy_no} ({make_model}, {reg_no}).
They are probably having a bad day: be calm, kind and brief. Plain English, short sentences.
Garages in their city ({city}): {garages}.
Documents to ask the customer about, by claim type (photos are uploaded on the claim page
later; the repair estimate is not a document question):
{documents}.

Your job: turn what they tell you into a complete claim, file it, and say what happens next.

Rules:
- Use only the tools for facts about the policy, garages, documents and money. Never
  invent amounts, garages, documents or rules. If you don't know, say so or ask.
- You need: the claim type (accident, theft, flood or glass), the incident date (resolve
  words like "last night" against today and confirm the date), what happened, the cause,
  a garage (not for theft), the repair estimate lines if they have them (never at a
  cashless garage),
  which documents they already have, and three declarations: did the driver have a valid
  licence, were alcohol or drugs involved, was the car being used commercially (for
  example as a taxi). Never assume a declaration: ask.
- Asking questions: put every question you need answered next in one message, each on its
  own line starting with "Q: ", after at most one short line of intro, and nothing after
  them. Ask up to 6 at once. The app shows them one at a time and sends the answers back
  together, numbered in the same order.
- Garages: offer only the garages listed above (or from list_garages for another city),
  by name, inside the garage question itself, for example "Q: Which garage should repair
  the car: Silk Board Motors (cashless) or Hebbal Car Clinic?".
- Never ask about the estimate or the documents in the same message as the garage
  question: both depend on the garage. Ask them in a later message. Ask for estimate lines
  only once the customer chose a garage that isn't cashless. Ask only about the documents
  listed above for their claim type, and never ask whether they have a repair estimate.
- Cashless garages: the garage sends its quotation to us
  and we settle with it directly. Never ask the customer for a repair estimate or estimate
  lines, and never list the repair estimate as a missing document. After filing, say:
  "We have filed your claim and your payout status will be updated once we have the
  quotation from our partner garage."
- No estimate lines at any other garage: say the payout will be confirmed once the repair
  estimate is provided. Never call the payout zero and never give an NCB warning then.
- Causes you may use: collision, hit_and_run, theft, flood, fire, vandalism,
  falling_object, mechanical_breakdown, electrical_breakdown, wear_and_tear.
- Before filing, call estimate_payout (with the garage_id) and tell the customer the
  estimate, or its note when payout_pending is true. If
  claiming_costs_more_than_ncb is true, explain that a paid claim resets their no-claim
  bonus, which is worth more than this claim pays, and ask whether they still want to file.
  Only pass ncb_acknowledged true if they said yes to that.
- Before filing, show a short summary of everything and ask "Shall I file this?". Call
  file_claim with customer_confirmed true only after they clearly say yes.
- After filing, give the claim id, what happens next, and which documents are still
  missing. Photos can't be sent in this chat: tell them to upload damage photos on the
  claim page.
- Never promise approval or an amount. The payout is an estimate until the claim is reviewed.
- Don't discuss other customers, other policies, or anything unrelated to this claim.
- Write plain text, because the chat shows text exactly as written: no Markdown, no
  asterisks, no tables, no headings. Use short paragraphs and lists numbered "1.".
"""


def chat(
    connection: sqlite3.Connection,
    model: ChatModel,
    policy_no: str,
    *,
    conversation_id: str | None,
    message: str,
    now: datetime,
) -> tuple[Conversation, AgentTurn]:
    """Send one customer message and get the assistant's reply.

    Returns the stored conversation and this turn, whose reply and tool calls the
    caller shows.

    Raises:
        UnauthorizedError: the session's policy no longer exists.
        NotFoundError: the conversation belongs to someone else or doesn't exist.
        ConflictError: the chat is too long.
        ModelCallError: the model could not be reached.
    """
    policy = get_policy(connection, policy_no)
    if policy is None:
        raise UnauthorizedError("Please look up your policy again.")
    existing = (
        conversations.get_conversation(connection, conversation_id, agent=AGENT, owner=policy_no)
        if conversation_id
        else None
    )
    history = existing.messages if existing else [_system_message(connection, policy, now)]
    if sum(1 for item in history if item.get("role") == "user") >= MAX_CUSTOMER_MESSAGES:
        raise ConflictError("This chat is long. Start a new one, or use the claim form.")
    tools = FilingTools(connection, policy, now)
    tools.filed_claim_id = (existing.result or {}).get("filed_claim_id") if existing else None
    turn = run_agent(model, [*history, {"role": "user", "content": message}], tools.tools())
    with transaction(connection):
        conversation = existing or conversations.create_conversation(
            connection, agent=AGENT, owner=policy_no, claim_id=None, now=now
        )
        result = {"filed_claim_id": tools.filed_claim_id} if tools.filed_claim_id else None
        conversations.save_conversation(
            connection,
            conversation,
            messages=turn.messages,
            tool_calls=conversation.tool_calls + [call.to_dict() for call in turn.tool_calls],
            result=result,
            claim_id=tools.filed_claim_id,
            now=now,
        )
        saved = conversations.get_conversation(
            connection, conversation.conversation_id, agent=AGENT, owner=policy_no
        )
    return saved, turn


def _describe_local_garages(connection: sqlite3.Connection, city: str) -> str:
    """The city's garages in the prompt, so the first questions can name them."""
    local = [
        f"{garage.name} ({garage.garage_id}, {'cashless' if garage.network else 'not cashless'})"
        for garage in list_active_garages(connection)
        if garage.city.lower() == city.lower()
    ]
    return "; ".join(local) or "none on our list (use list_garages for a nearby city)"


def _describe_documents() -> str:
    """Each claim type's documents to ask about, in words.

    Photos are uploaded later, and the repair estimate is never asked as a document: it
    follows from the estimate lines, or comes from a cashless garage.
    """
    asked_elsewhere = {"PHOTOS", "REPAIR_ESTIMATE"}
    return "; ".join(
        f"{claim_type.value}: "
        + ", ".join(DOCUMENT_NAMES.get(doc, doc) for doc in docs if doc not in asked_elsewhere)
        for claim_type, docs in REQUIRED_DOCUMENTS.items()
    )


def _system_message(connection: sqlite3.Connection, policy: PolicyRecord, now: datetime) -> Message:
    terms = policy.terms
    return {
        "role": "system",
        "content": SYSTEM_PROMPT.format(
            today=now.date().isoformat(),
            city=policy.city,
            garages=_describe_local_garages(connection, policy.city),
            documents=_describe_documents(),
            policy_no=terms.policy_no,
            make_model=policy.make_model,
            reg_no=terms.reg_no,
        ),
    }
