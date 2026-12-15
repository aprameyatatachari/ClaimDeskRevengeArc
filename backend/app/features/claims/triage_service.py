"""Filing a claim and re-running triage: the engine's decisions, stored and announced."""

from __future__ import annotations

import json
import sqlite3
from dataclasses import asdict, dataclass
from datetime import date, datetime
from typing import Any

from app.features.claims import messages, repository
from app.features.claims.activity import EventInput, queue_notification, record_event, save_photo
from app.features.engine import (
    Assessment,
    ClaimInput,
    ClaimStatus,
    ClaimType,
    Declarations,
    EstimateLine,
    Template,
    TriageOptions,
    assess_claim,
)
from app.features.reference.repository import (
    PolicyRecord,
    get_garage,
    get_policy,
    normalize_registration,
)
from app.shared.errors import ConflictError, InvalidInputError, NotFoundError

ENGINE = "engine"
# Stored like the customer's answer to the advisory, so later re-triage keeps skipping R6.
NCB_PROCEED = "proceed"
DECIDED_STATUSES = frozenset(
    {ClaimStatus.FAST_TRACK_APPROVED, ClaimStatus.APPROVED, ClaimStatus.REJECTED}
)


@dataclass(frozen=True)
class ClaimDraft:
    """A validated claim ready to file. ``reported_at`` None means 'now'.

    ``ncb_acknowledged`` means the customer saw the no-claim bonus warning before filing
    and chose to claim anyway, so R6 is skipped and the choice is stored as 'proceed'.
    """

    claim_id: str | None
    policy_no: str
    reg_no: str | None
    claim_type: ClaimType
    incident_date: date
    reported_at: datetime | None
    garage_id: str | None
    description: str
    declarations: Declarations
    documents: frozenset[str]
    estimate: tuple[EstimateLine, ...]
    ncb_acknowledged: bool = False


@dataclass(frozen=True)
class PhotoUpload:
    filename: str
    media_type: str
    content: bytes


@dataclass(frozen=True)
class FiledClaim:
    claim_id: str
    assessment: Assessment


def _load_policy(connection: sqlite3.Connection, draft: ClaimDraft) -> PolicyRecord:
    policy = get_policy(connection, draft.policy_no)
    if policy is None:
        raise InvalidInputError(f"Policy {draft.policy_no} was not found.")
    if draft.reg_no is not None and normalize_registration(draft.reg_no) != normalize_registration(
        policy.terms.reg_no
    ):
        raise InvalidInputError("The vehicle registration doesn't match this policy.")
    return policy


def _check_dates(draft: ClaimDraft, policy: PolicyRecord, reported_at: datetime) -> None:
    if draft.incident_date < policy.terms.first_registration_date:
        raise InvalidInputError("The incident date is before the car was first registered.")
    if reported_at.date() < draft.incident_date:
        raise InvalidInputError("The claim can't be reported before the incident happened.")


def _check_garage(connection: sqlite3.Connection, draft: ClaimDraft) -> None:
    if draft.garage_id is None:
        if draft.claim_type != ClaimType.THEFT:
            raise InvalidInputError("Choose a garage for the repair.")
        return
    garage = get_garage(connection, draft.garage_id)
    if garage is None:
        raise InvalidInputError(f"Garage {draft.garage_id} was not found.")
    if not garage.active:
        raise InvalidInputError(f"{garage.name} no longer takes ClaimDesk claims. Choose another.")


def _resolve_claim_id(connection: sqlite3.Connection, requested: str | None) -> str:
    if requested is None:
        return repository.next_claim_id(connection)
    if repository.claim_exists(connection, requested):
        raise ConflictError(f"Claim {requested} already exists.")
    return requested


def serialise_assessment(assessment: Assessment) -> dict[str, Any]:
    """The decision as stored on the claim, for both apps to explain."""
    stored: dict[str, Any] = json.loads(json.dumps(asdict(assessment)))
    return stored


def _announce(
    connection: sqlite3.Connection, claim_id: str, assessment: Assessment, now: datetime
) -> None:
    """Write the notifications the engine asked for to the outbox (B4)."""
    for template in assessment.notifications:
        payload: dict[str, Any]
        if template == Template.ACK:
            text, payload = messages.ack_message(claim_id), {}
        elif template == Template.DOCS_MISSING:
            missing = list(assessment.missing_documents)
            text = messages.docs_missing_message(claim_id, missing)
            payload = {"missing_documents": missing}
        elif template == Template.GARAGE_QUOTE_PENDING:
            text, payload = messages.garage_quote_pending_message(claim_id), {}
        elif template == Template.APPROVED:
            amount = assessment.estimated_payable_inr
            text, payload = messages.approved_message(claim_id, amount), {"amount_inr": amount}
        else:
            payout, stake = assessment.estimated_payable_inr, assessment.ncb_at_stake_inr
            text = messages.ncb_advisory_message(claim_id, payout, stake)
            payload = {"payout_inr": payout, "ncb_at_stake_inr": stake}
        queue_notification(connection, claim_id, now, template, text, payload)


def _assessment_values(assessment: Assessment, now: datetime) -> dict[str, Any]:
    values: dict[str, Any] = {
        "status": assessment.status.value,
        "status_updated_at": now,
        "breach_alerted": False,
        "estimated_payable_inr": assessment.estimated_payable_inr,
        "ncb_at_stake_inr": assessment.ncb_at_stake_inr,
        "flags": list(assessment.flags),
        "missing_documents": list(assessment.missing_documents),
        "docs_requested_by": ENGINE if assessment.status == ClaimStatus.DOCS_PENDING else None,
        "decision": serialise_assessment(assessment),
    }
    if assessment.status == ClaimStatus.DOCS_PENDING:
        values.update(reminders_sent=0, last_reminder_at=None)
    if assessment.status == ClaimStatus.FAST_TRACK_APPROVED:
        values["approved_amount_inr"] = assessment.estimated_payable_inr
    return values


def _new_claim_row(
    claim: ClaimInput,
    draft: ClaimDraft,
    policy: PolicyRecord,
    actor: str,
    now: datetime,
    assessment: Assessment,
    *,
    garage_id: str | None,
) -> dict[str, Any]:
    return {
        "claim_id": claim.claim_id,
        "policy_no": policy.terms.policy_no,
        "claim_type": claim.claim_type.value,
        "incident_date": claim.incident_date,
        "reported_at": claim.reported_at,
        "garage_id": garage_id,
        "description": draft.description,
        "driver_had_valid_licence": claim.declarations.driver_had_valid_licence,
        "alcohol_involved": claim.declarations.alcohol_involved,
        "commercial_use": claim.declarations.commercial_use,
        "cause": claim.declarations.cause,
        "source": actor,
        "created_at": now,
        "first_decided_at": now if assessment.status in DECIDED_STATUSES else None,
        "ncb_choice": NCB_PROCEED if draft.ncb_acknowledged else None,
        **_assessment_values(assessment, now),
    }


def file_claim(
    connection: sqlite3.Connection,
    draft: ClaimDraft,
    *,
    actor: str,
    now: datetime,
    photos: tuple[PhotoUpload, ...] = (),
) -> FiledClaim:
    """Validate, triage and store a new claim with its audit trail and outbox.

    Call inside a transaction. Photos count as the PHOTOS document (Part D3.8).

    Raises:
        InvalidInputError: unknown policy or garage, mismatched registration, bad dates.
        ConflictError: the requested claim id is taken.
    """
    policy = _load_policy(connection, draft)
    reported_at = draft.reported_at or now
    _check_dates(draft, policy, reported_at)
    _check_garage(connection, draft)
    claim_id = _resolve_claim_id(connection, draft.claim_id)
    documents = draft.documents | ({"PHOTOS"} if photos else set())

    garage = get_garage(connection, draft.garage_id) if draft.garage_id else None
    prior = repository.list_prior_claims(connection, policy.terms.policy_no)
    claim = ClaimInput(
        claim_id=claim_id,
        claim_type=draft.claim_type,
        incident_date=draft.incident_date,
        reported_at=reported_at,
        declarations=draft.declarations,
        documents_submitted=frozenset(documents),
        estimate=draft.estimate,
    )
    options = TriageOptions(skip_ncb_advisory=draft.ncb_acknowledged)
    assessment = assess_claim(
        claim, policy.terms, garage.to_engine() if garage else None, prior, options
    )

    repository.insert_claim(
        connection,
        _new_claim_row(
            claim,
            draft,
            policy,
            actor,
            now,
            assessment,
            garage_id=garage.garage_id if garage else None,
        ),
    )
    repository.add_documents(connection, claim_id, set(documents))
    repository.replace_estimate(connection, claim_id, draft.estimate)
    for photo in photos:
        save_photo(connection, claim_id, now, photo.filename, photo.media_type, photo.content)

    record_event(
        connection,
        claim_id,
        now,
        EventInput(actor=actor, event_type="FILED", public_message="You filed this claim."),
    )
    record_event(
        connection,
        claim_id,
        now,
        EventInput(
            actor=ENGINE,
            event_type="TRIAGED",
            to_status=assessment.status,
            public_message=messages.timeline_message(assessment.status),
            internal_note=assessment.reason,
        ),
    )
    _announce(connection, claim_id, assessment, now)
    return FiledClaim(claim_id=claim_id, assessment=assessment)


def retriage(
    connection: sqlite3.Connection,
    claim_id: str,
    *,
    now: datetime,
    options: TriageOptions,
) -> Assessment:
    """Run the playbook again after the claim changed (Part D4.1, D4.2)."""
    record = repository.get_claim(connection, claim_id)
    if record is None:
        raise NotFoundError(f"Claim {claim_id} was not found.")
    policy = get_policy(connection, record.policy_no)
    if policy is None:
        raise NotFoundError(f"Policy {record.policy_no} was not found.")
    garage = get_garage(connection, record.garage_id) if record.garage_id else None
    prior = repository.list_prior_claims(connection, record.policy_no)
    assessment = assess_claim(
        record.to_engine_input(),
        policy.terms,
        garage.to_engine() if garage else None,
        prior,
        options,
    )
    values = _assessment_values(assessment, now)
    if assessment.status in DECIDED_STATUSES and record.first_decided_at is None:
        values["first_decided_at"] = now
    repository.update_claim(connection, claim_id, values)
    record_event(
        connection,
        claim_id,
        now,
        EventInput(
            actor=ENGINE,
            event_type="RETRIAGED",
            from_status=record.status,
            to_status=assessment.status,
            public_message=messages.timeline_message(assessment.status),
            internal_note=assessment.reason,
        ),
    )
    _announce(connection, claim_id, assessment, now)
    return assessment
