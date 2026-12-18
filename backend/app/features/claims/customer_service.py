"""Customer actions after filing: photos, documents, the NCB choice and withdrawal."""

from __future__ import annotations

import sqlite3
from datetime import datetime

from app.features.claims import messages, repository, take_back
from app.features.claims.activity import (
    EventInput,
    list_events,
    queue_notification,
    record_event,
    save_photo,
)
from app.features.claims.repository import ClaimRecord
from app.features.claims.triage_service import PhotoUpload, retriage
from app.features.engine import TERMINAL_STATUSES, ClaimStatus, Template, TriageOptions
from app.shared.errors import ConflictError, NotFoundError

CUSTOMER = "customer"
PROCEED = "proceed"
WITHDRAW = "withdraw"


def get_customer_claim(
    connection: sqlite3.Connection, policy_no: str, claim_id: str
) -> ClaimRecord:
    """Load a claim only if it belongs to the signed-in policy.

    Raises:
        NotFoundError: unknown claim, or a claim on another policy (never reveal which).
    """
    record = repository.get_claim(connection, claim_id)
    if record is None or record.policy_no != policy_no:
        raise NotFoundError(f"Claim {claim_id} was not found.")
    return record


def _require_open(record: ClaimRecord) -> None:
    if record.status in TERMINAL_STATUSES:
        raise ConflictError(f"Claim {record.claim_id} is closed and can't be changed.")


def _resolve_outstanding(
    connection: sqlite3.Connection, record: ClaimRecord, provided: set[str], now: datetime
) -> None:
    """Tick off requested documents; continue the claim once everything is in (Part D4.2)."""
    if record.status != ClaimStatus.DOCS_PENDING:
        return
    remaining = [doc for doc in record.missing_documents if doc not in provided]
    if remaining:
        repository.update_claim(connection, record.claim_id, {"missing_documents": remaining})
        return
    if record.docs_requested_by == "ops":
        repository.update_claim(
            connection,
            record.claim_id,
            {
                "status": ClaimStatus.MANUAL_REVIEW.value,
                "status_updated_at": now,
                "missing_documents": [],
                "breach_alerted": False,
            },
        )
        record_event(
            connection,
            record.claim_id,
            now,
            EventInput(
                actor=CUSTOMER,
                event_type="STATUS_CHANGED",
                from_status=record.status,
                to_status=ClaimStatus.MANUAL_REVIEW,
                public_message="Thanks, we have everything we asked for. A reviewer will continue.",
            ),
        )
        return
    options = TriageOptions(skip_ncb_advisory=record.ncb_choice == PROCEED, acknowledge=False)
    retriage(connection, record.claim_id, now=now, options=options)


def add_photos(
    connection: sqlite3.Connection,
    policy_no: str,
    claim_id: str,
    photos: tuple[PhotoUpload, ...],
    now: datetime,
) -> None:
    """Store photos as the PHOTOS document. Call inside a transaction."""
    record = get_customer_claim(connection, policy_no, claim_id)
    _require_open(record)
    for photo in photos:
        save_photo(connection, claim_id, now, photo.filename, photo.media_type, photo.content)
    repository.add_documents(connection, claim_id, {"PHOTOS"})
    count = len(photos)
    record_event(
        connection,
        claim_id,
        now,
        EventInput(
            actor=CUSTOMER,
            event_type="PHOTOS_ADDED",
            public_message=f"You added {count} photo{'s' if count != 1 else ''}.",
        ),
    )
    _resolve_outstanding(connection, record, {"PHOTOS"}, now)


def add_documents(
    connection: sqlite3.Connection,
    policy_no: str,
    claim_id: str,
    documents: list[str],
    now: datetime,
) -> None:
    """Record documents the customer now has. Call inside a transaction."""
    record = get_customer_claim(connection, policy_no, claim_id)
    _require_open(record)
    new_documents = set(documents)
    repository.add_documents(connection, claim_id, new_documents)
    record_event(
        connection,
        claim_id,
        now,
        EventInput(
            actor=CUSTOMER,
            event_type="DOCUMENTS_ADDED",
            public_message=f"You added your {messages.describe_documents(sorted(new_documents))}.",
        ),
    )
    _resolve_outstanding(connection, record, new_documents, now)


def _withdraw(connection: sqlite3.Connection, record: ClaimRecord, now: datetime) -> None:
    repository.update_claim(
        connection,
        record.claim_id,
        {"status": ClaimStatus.WITHDRAWN.value, "status_updated_at": now},
    )
    record_event(
        connection,
        record.claim_id,
        now,
        EventInput(
            actor=CUSTOMER,
            event_type="WITHDRAWN",
            from_status=record.status,
            to_status=ClaimStatus.WITHDRAWN,
            public_message=messages.timeline_message(ClaimStatus.WITHDRAWN),
        ),
    )
    text = messages.withdrawn_message(record.claim_id)
    queue_notification(connection, record.claim_id, now, Template.WITHDRAWN, text)


def decide_ncb(
    connection: sqlite3.Connection, policy_no: str, claim_id: str, choice: str, now: datetime
) -> None:
    """Act on the customer's NCB advisory choice (Part D4.1). Call inside a transaction."""
    record = get_customer_claim(connection, policy_no, claim_id)
    if record.status != ClaimStatus.CUSTOMER_CONFIRMATION_PENDING:
        raise ConflictError(f"Claim {claim_id} isn't waiting for your decision.")
    repository.update_claim(connection, claim_id, {"ncb_choice": choice})
    if choice == WITHDRAW:
        _withdraw(connection, record, now)
        return
    record_event(
        connection,
        claim_id,
        now,
        EventInput(
            actor=CUSTOMER,
            event_type="NCB_DECISION",
            public_message="You chose to go ahead with the claim.",
        ),
    )
    retriage(
        connection,
        claim_id,
        now=now,
        options=TriageOptions(skip_ncb_advisory=True, acknowledge=False),
    )


def take_back_claim(
    connection: sqlite3.Connection, policy_no: str, claim_id: str, now: datetime
) -> ClaimRecord:
    """Withdraw a just-filed claim so the customer can edit and send it again.

    Call inside a transaction. Returns the claim as it was, so its answers can be reopened.

    Raises:
        ConflictError: the window has passed, the claim is closed, or staff have acted on it.
    """
    record = get_customer_claim(connection, policy_no, claim_id)
    if not take_back.can_take_back(record, list_events(connection, claim_id), now):
        raise ConflictError(
            f"Claim {claim_id} can no longer be taken back. You can still add documents, "
            "or withdraw it and file a new one."
        )
    repository.update_claim(
        connection,
        claim_id,
        {"status": ClaimStatus.WITHDRAWN.value, "status_updated_at": now},
    )
    record_event(
        connection,
        claim_id,
        now,
        EventInput(
            actor=CUSTOMER,
            event_type="TAKEN_BACK",
            from_status=record.status,
            to_status=ClaimStatus.WITHDRAWN,
            public_message="You took this claim back to change it.",
            internal_note="Taken back by the customer within the edit window; "
            "a corrected claim may follow under a new reference.",
        ),
    )
    return record


def withdraw_claim(
    connection: sqlite3.Connection, policy_no: str, claim_id: str, now: datetime
) -> None:
    """Withdraw an open claim. Call inside a transaction."""
    record = get_customer_claim(connection, policy_no, claim_id)
    _require_open(record)
    _withdraw(connection, record, now)
