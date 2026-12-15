"""Customer-facing copy for notifications and the claim timeline.

Written for someone having a bad day: say what happened, what we need, and what is
next, in plain words. Internal rule names never appear here.
"""

from __future__ import annotations

from app.features.engine import ClaimStatus, Template, format_inr

DOCUMENT_NAMES: dict[str, str] = {
    "RC": "registration certificate (RC)",
    "DRIVING_LICENCE": "driving licence",
    "REPAIR_ESTIMATE": "repair estimate from the garage",
    "PHOTOS": "photos of the damage",
    "FIR": "police FIR",
    "BOTH_KEYS": "both car keys",
}


def describe_documents(doc_types: tuple[str, ...] | list[str]) -> str:
    """'A, B and C' in plain words."""
    names = [DOCUMENT_NAMES.get(doc, doc.replace("_", " ").lower()) for doc in doc_types]
    if len(names) <= 1:
        return "".join(names)
    return ", ".join(names[:-1]) + " and " + names[-1]


def ack_message(claim_id: str) -> str:
    return f"We've received claim {claim_id}. You can track every step in ClaimDesk."


def docs_missing_message(claim_id: str, missing: tuple[str, ...] | list[str]) -> str:
    return (
        f"To move claim {claim_id} forward we need your {describe_documents(missing)}. "
        "Upload them from the claim page."
    )


def garage_quote_pending_message(claim_id: str) -> str:
    return (
        f"We have filed claim {claim_id}. Your payout status will be updated once we have "
        "the quotation from our partner garage."
    )


def garage_quote_received_message(claim_id: str) -> str:
    return f"Our partner garage has sent the quotation for claim {claim_id}."


def approved_message(claim_id: str, amount_inr: int) -> str:
    return f"Good news: claim {claim_id} is approved for {format_inr(amount_inr)}."


def ncb_advisory_message(claim_id: str, payout_inr: int, ncb_at_stake_inr: int) -> str:
    return (
        f"Claim {claim_id} would pay about {format_inr(payout_inr)}, but claiming means "
        f"losing a no-claim bonus worth {format_inr(ncb_at_stake_inr)} at renewal. "
        "Tell us if you want to go ahead or keep your bonus."
    )


def reminder_message(claim_id: str, missing: tuple[str, ...], reminder_number: int) -> str:
    return (
        f"Reminder {reminder_number} of 3: claim {claim_id} is waiting for your "
        f"{describe_documents(missing)}."
    )


def auto_closed_message(claim_id: str) -> str:
    return (
        f"We've closed claim {claim_id} because the documents didn't arrive in 15 days. "
        "Contact us to reopen it."
    )


def sla_breach_message(claim_id: str, status: ClaimStatus, hours: int) -> str:
    return f"{claim_id} has been in {status.value} for {hours} hours, over the 48-hour SLA."


def rejected_message(claim_id: str, reason: str) -> str:
    return f"We're sorry: claim {claim_id} can't be paid. {reason}"


def settled_message(claim_id: str, amount_inr: int | None) -> str:
    if not amount_inr:
        return f"Claim {claim_id} is settled."
    return f"Claim {claim_id} is settled. We have paid {format_inr(amount_inr)}."


def withdrawn_message(claim_id: str) -> str:
    return f"Claim {claim_id} is withdrawn. Your no-claim bonus is safe."


TRIAGE_TIMELINE: dict[ClaimStatus, str] = {
    ClaimStatus.DOCS_PENDING: "We checked your claim. A few documents are still needed.",
    ClaimStatus.AWAITING_GARAGE_QUOTE: (
        "We've filed your claim. Your payout will be updated once our partner garage "
        "sends its quotation."
    ),
    ClaimStatus.MANUAL_REVIEW: "A claims reviewer is checking your claim.",
    ClaimStatus.SENIOR_REVIEW: "A senior claims reviewer is checking your claim.",
    ClaimStatus.REJECT_RECOMMENDED: "A claims reviewer is checking your claim.",
    ClaimStatus.CUSTOMER_CONFIRMATION_PENDING: "We need your decision: claim, or keep your bonus.",
    ClaimStatus.FAST_TRACK_APPROVED: "Your claim was approved on the fast track.",
    ClaimStatus.APPROVED: "Your claim is approved.",
    ClaimStatus.SETTLED: "Your claim is settled.",
    ClaimStatus.REJECTED: "Your claim can't be paid.",
    ClaimStatus.AUTO_CLOSED: "Your claim was closed because documents didn't arrive.",
    ClaimStatus.WITHDRAWN: "You withdrew this claim.",
}


def timeline_message(status: ClaimStatus) -> str:
    """The public line shown on the tracker when a claim enters ``status``."""
    return TRIAGE_TIMELINE[status]


TEMPLATE_FOR_OPS_STATUS: dict[ClaimStatus, Template] = {
    ClaimStatus.APPROVED: Template.APPROVED,
    ClaimStatus.REJECTED: Template.REJECTED,
    ClaimStatus.SETTLED: Template.SETTLED,
    ClaimStatus.DOCS_PENDING: Template.DOCS_MISSING,
}
