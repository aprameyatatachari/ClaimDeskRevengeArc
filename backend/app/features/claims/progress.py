"""Where a claim stands and who acts next, in words both apps can show."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from app.features.claims.messages import describe_documents
from app.features.claims.repository import ClaimRecord
from app.features.engine import (
    REVIEW_STATUSES,
    ClaimStatus,
    format_inr,
    next_reminder_due,
    review_deadline,
)
from app.features.reference.repository import GarageRecord

SLA_DUE_SOON_HOURS = 12


@dataclass(frozen=True)
class CustomerStatus:
    key: str
    label: str


CUSTOMER_STATUS: dict[ClaimStatus, CustomerStatus] = {
    ClaimStatus.DOCS_PENDING: CustomerStatus("needs_documents", "Documents needed"),
    ClaimStatus.AWAITING_GARAGE_QUOTE: CustomerStatus("with_garage", "With our partner garage"),
    ClaimStatus.MANUAL_REVIEW: CustomerStatus("under_review", "Under review"),
    ClaimStatus.SENIOR_REVIEW: CustomerStatus("under_review", "Under review"),
    # A recommended rejection is still a review until a human confirms it (B4).
    ClaimStatus.REJECT_RECOMMENDED: CustomerStatus("under_review", "Under review"),
    ClaimStatus.CUSTOMER_CONFIRMATION_PENDING: CustomerStatus(
        "decision_needed", "Your decision needed"
    ),
    ClaimStatus.FAST_TRACK_APPROVED: CustomerStatus("approved", "Approved"),
    ClaimStatus.APPROVED: CustomerStatus("approved", "Approved"),
    ClaimStatus.SETTLED: CustomerStatus("settled", "Settled"),
    ClaimStatus.REJECTED: CustomerStatus("rejected", "Not payable"),
    ClaimStatus.AUTO_CLOSED: CustomerStatus("closed", "Closed"),
    ClaimStatus.WITHDRAWN: CustomerStatus("withdrawn", "Withdrawn"),
}

HIDDEN_PAYOUT_STATUSES = frozenset({ClaimStatus.REJECT_RECOMMENDED, ClaimStatus.REJECTED})


@dataclass(frozen=True)
class NextAction:
    """The one thing that happens next.

    ``owner`` is "customer", "ops", "garage" or "none". ``due_at`` is when we expect it.
    """

    owner: str
    title: str
    detail: str
    due_at: datetime | None


def _approved_action(record: ClaimRecord, garage: GarageRecord | None) -> NextAction:
    amount = record.approved_amount_inr or record.estimated_payable_inr
    if garage and garage.network:
        return NextAction(
            "garage",
            f"Take your car to {garage.name}",
            f"Cashless repair: we pay the garage up to {format_inr(amount)} directly.",
            None,
        )
    return NextAction(
        "customer",
        "Get the repair done and keep the bills",
        f"We'll reimburse up to {format_inr(amount)} once you share the final invoice.",
        None,
    )


def next_action(record: ClaimRecord, garage: GarageRecord | None) -> NextAction:
    """What happens next for this claim, from the customer's point of view."""
    status = record.status
    if status == ClaimStatus.DOCS_PENDING:
        missing = describe_documents(record.missing_documents) or "a few documents"
        return NextAction(
            "customer",
            "Upload your documents",
            f"We need your {missing}.",
            next_reminder_due(record.to_sla_state()),
        )
    if status == ClaimStatus.AWAITING_GARAGE_QUOTE:
        garage_name = garage.name if garage else "our partner garage"
        return NextAction(
            "garage",
            "Our partner garage is preparing the quotation",
            f"Your payout status will be updated once we have the quotation from {garage_name}. "
            "There's nothing you need to send.",
            None,
        )
    if status == ClaimStatus.CUSTOMER_CONFIRMATION_PENDING:
        return NextAction(
            "customer",
            "Decide: claim now or keep your no-claim bonus",
            f"This claim pays about {format_inr(record.estimated_payable_inr)}; "
            f"your bonus is worth {format_inr(record.ncb_at_stake_inr)} at renewal.",
            None,
        )
    if status in REVIEW_STATUSES or status == ClaimStatus.REJECT_RECOMMENDED:
        return NextAction(
            "ops",
            "A claims reviewer is checking your claim",
            "Most reviews finish within 48 hours. We'll message you as soon as it's decided.",
            review_deadline(record.to_sla_state()),
        )
    if status in (ClaimStatus.FAST_TRACK_APPROVED, ClaimStatus.APPROVED):
        return _approved_action(record, garage)
    if status == ClaimStatus.AUTO_CLOSED:
        return NextAction(
            "customer", "Contact us to reopen", "Send the documents and we'll continue.", None
        )
    return NextAction("none", "Nothing more to do", "This claim is complete.", None)


@dataclass(frozen=True)
class SlaView:
    """How close a claim is to breaking its SLA, for the ops queue."""

    state: str  # "ok", "due_soon", "breached" or "none"
    hours_in_status: int
    deadline: datetime | None


def sla_view(record: ClaimRecord, now: datetime) -> SlaView:
    hours = max(0, int((now - record.status_updated_at).total_seconds() // 3600))
    if record.status in REVIEW_STATUSES:
        deadline = review_deadline(record.to_sla_state())
    elif record.status == ClaimStatus.DOCS_PENDING:
        deadline = next_reminder_due(record.to_sla_state())
    else:
        return SlaView("none", hours, None)
    remaining_hours = (deadline - now).total_seconds() / 3600
    if remaining_hours < 0:
        state = "breached" if record.status in REVIEW_STATUSES else "due_soon"
    elif remaining_hours <= SLA_DUE_SOON_HOURS:
        state = "due_soon"
    else:
        state = "ok"
    return SlaView(state, hours, deadline)
