"""Ops actions on a claim: status changes, approvals, rejections, messages and notes.

Money and rejections always need a human and a reason (Part D4.3, D4.4), and only
senior ops or an admin may make them (see ``authority``).
"""

from __future__ import annotations

import sqlite3
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from app.features.auth.repository import UserRecord
from app.features.claims import messages, repository
from app.features.claims.activity import EventInput, queue_notification, record_event
from app.features.claims.authority import actor_label, check_update_authority
from app.features.claims.escalation import ESCALATION_LABELS, EscalationTag
from app.features.claims.repository import ClaimRecord
from app.features.claims.schemas import OpsUpdateIn
from app.features.engine import ClaimStatus, Template, format_inr
from app.features.reference.repository import get_policy
from app.shared.errors import ConflictError, InvalidInputError, NotFoundError

OPS = "ops"
S = ClaimStatus


@dataclass(frozen=True)
class OpsContext:
    """Who is acting, and when."""

    staff: UserRecord
    now: datetime


OPS_TRANSITIONS: dict[ClaimStatus, frozenset[ClaimStatus]] = {
    S.DOCS_PENDING: frozenset({S.MANUAL_REVIEW, S.SENIOR_REVIEW, S.REJECTED}),
    # Normally left by adding the garage's quotation, which reruns triage.
    S.AWAITING_GARAGE_QUOTE: frozenset({S.MANUAL_REVIEW, S.SENIOR_REVIEW, S.REJECTED}),
    S.MANUAL_REVIEW: frozenset({S.SENIOR_REVIEW, S.DOCS_PENDING, S.APPROVED, S.REJECTED}),
    S.SENIOR_REVIEW: frozenset({S.MANUAL_REVIEW, S.DOCS_PENDING, S.APPROVED, S.REJECTED}),
    S.REJECT_RECOMMENDED: frozenset(
        {S.MANUAL_REVIEW, S.SENIOR_REVIEW, S.DOCS_PENDING, S.APPROVED, S.REJECTED}
    ),
    # The customer decides on an NCB advisory; ops can only message them.
    S.CUSTOMER_CONFIRMATION_PENDING: frozenset(),
    S.FAST_TRACK_APPROVED: frozenset({S.MANUAL_REVIEW, S.SENIOR_REVIEW, S.SETTLED}),
    S.APPROVED: frozenset({S.SETTLED}),
    S.AUTO_CLOSED: frozenset({S.DOCS_PENDING}),
    S.SETTLED: frozenset(),
    S.REJECTED: frozenset(),
    S.WITHDRAWN: frozenset(),
}


def allowed_transitions(status: ClaimStatus) -> list[str]:
    """Statuses ops may move a claim to from ``status``, in a stable order."""
    return [target.value for target in ClaimStatus if target in OPS_TRANSITIONS[status]]


def _check_transition(record: ClaimRecord, update: OpsUpdateIn) -> None:
    target = update.status
    if update.requested_documents and target != S.DOCS_PENDING:
        raise InvalidInputError("Requested documents go with the DOCS_PENDING status.")
    if update.approved_amount_inr is not None and target != S.APPROVED:
        raise InvalidInputError("An approved amount goes with the APPROVED status.")
    if update.escalation_tag is not None and target != S.SENIOR_REVIEW:
        raise InvalidInputError("An escalation tag goes with the SENIOR_REVIEW status.")
    if target is None:
        return
    if target == record.status:
        raise ConflictError(f"{record.claim_id} is already {target.value}.")
    if target not in OPS_TRANSITIONS[record.status]:
        raise ConflictError(
            f"{record.claim_id} can't move from {record.status.value} to {target.value}."
        )


def _check_requirements(
    connection: sqlite3.Connection, record: ClaimRecord, update: OpsUpdateIn
) -> None:
    if update.status == S.DOCS_PENDING and not update.requested_documents:
        raise InvalidInputError("Say which documents the customer needs to send.")
    if update.status == S.REJECTED and not update.public_message:
        raise InvalidInputError("A rejection needs a reason the customer can read.")
    if update.status == S.SENIOR_REVIEW and update.escalation_tag is None:
        raise InvalidInputError("Tag the claim with why it needs senior review.")
    if update.escalation_tag == EscalationTag.OTHER and not update.internal_note:
        raise InvalidInputError("Add an internal note explaining the escalation.")
    if update.status != S.APPROVED:
        return
    amount = update.approved_amount_inr
    if amount is None:
        raise InvalidInputError("Enter the approved amount.")
    policy = get_policy(connection, record.policy_no)
    if policy and amount > policy.terms.idv_inr:
        raise InvalidInputError(
            f"The amount can't exceed the IDV of {format_inr(policy.terms.idv_inr)}."
        )
    if amount > record.estimated_payable_inr and not update.internal_note:
        raise InvalidInputError("Add an internal note explaining an amount above the estimate.")


def _status_values(record: ClaimRecord, update: OpsUpdateIn, now: datetime) -> dict[str, Any]:
    target = update.status
    assert target is not None
    values: dict[str, Any] = {
        "status": target.value,
        "status_updated_at": now,
        "breach_alerted": False,
        "escalation_tag": update.escalation_tag.value if update.escalation_tag else None,
    }
    if target == S.DOCS_PENDING:
        values.update(
            missing_documents=update.requested_documents or [],
            docs_requested_by=OPS,
            reminders_sent=0,
            last_reminder_at=None,
        )
    if target == S.APPROVED:
        values["approved_amount_inr"] = update.approved_amount_inr
    if target in (S.APPROVED, S.REJECTED) and record.first_decided_at is None:
        values["first_decided_at"] = now
    return values


def _notify(
    record: ClaimRecord, update: OpsUpdateIn
) -> tuple[Template, str, dict[str, Any]] | None:
    claim_id, target, extra = record.claim_id, update.status, update.public_message
    if target == S.REJECTED:
        return Template.REJECTED, messages.rejected_message(claim_id, extra or ""), {}
    if target == S.APPROVED:
        amount = update.approved_amount_inr or 0
        text = messages.approved_message(claim_id, amount)
        return Template.APPROVED, f"{text} {extra}" if extra else text, {"amount_inr": amount}
    if target == S.SETTLED:
        settled = record.approved_amount_inr
        return (
            Template.SETTLED,
            messages.settled_message(claim_id, settled),
            {"amount_inr": settled},
        )
    if target == S.DOCS_PENDING:
        missing = update.requested_documents or []
        text = messages.docs_missing_message(claim_id, missing)
        return (
            Template.DOCS_MISSING,
            f"{text} {extra}" if extra else text,
            {"missing_documents": missing},
        )
    if extra:
        return Template.UPDATE, extra, {}
    return None


def _internal_note(update: OpsUpdateIn) -> str | None:
    if update.escalation_tag is None:
        return update.internal_note
    tag = f"Escalated: {ESCALATION_LABELS[update.escalation_tag]}."
    return f"{tag} {update.internal_note}" if update.internal_note else tag


def apply_ops_update(
    connection: sqlite3.Connection,
    claim_id: str,
    update: OpsUpdateIn,
    context: OpsContext,
) -> None:
    """Apply one ops change with its audit event and customer message.

    Call inside a transaction.

    Raises:
        ForbiddenError: the staff member's role may not make this change.
        NotFoundError: unknown claim.
        ConflictError: the status change isn't allowed from the current status.
        InvalidInputError: a required amount, reason or document list is missing.
    """
    check_update_authority(context.staff.role, update)
    now = context.now
    record = repository.get_claim(connection, claim_id)
    if record is None:
        raise NotFoundError(f"Claim {claim_id} was not found.")
    _check_transition(record, update)
    _check_requirements(connection, record, update)

    if update.status is not None:
        repository.update_claim(connection, claim_id, _status_values(record, update, now))
    public_message = update.public_message
    if update.status is not None and public_message is None:
        public_message = messages.timeline_message(update.status)
    record_event(
        connection,
        claim_id,
        now,
        EventInput(
            actor=actor_label(context.staff),
            event_type="STATUS_CHANGED" if update.status else "NOTE",
            from_status=record.status if update.status else None,
            to_status=update.status,
            public_message=public_message,
            internal_note=_internal_note(update),
        ),
    )
    notification = _notify(record, update)
    if notification:
        template, text, payload = notification
        queue_notification(connection, claim_id, now, template, text, payload)
