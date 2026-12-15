"""The partner garage's quotation for a cashless claim, entered by ops."""

from __future__ import annotations

import sqlite3
from datetime import datetime

from app.features.auth.repository import UserRecord
from app.features.claims import messages, repository
from app.features.claims.activity import EventInput, record_event
from app.features.claims.authority import actor_label, check_estimate_authority
from app.features.claims.triage_service import retriage
from app.features.engine import ClaimStatus, EstimateLine, TriageOptions
from app.shared.errors import ConflictError, NotFoundError

GARAGE_ESTIMATE_DOCUMENT = "REPAIR_ESTIMATE"


def add_garage_quote(
    connection: sqlite3.Connection,
    claim_id: str,
    lines: tuple[EstimateLine, ...],
    staff: UserRecord,
    now: datetime,
) -> None:
    """Record the garage's estimate lines and run the playbook again.

    The quotation is the repair estimate, so it also counts as that document. Triage then
    decides as for any claim: fast track, review, or the customer's NCB choice. Call
    inside a transaction.

    Raises:
        ForbiddenError: the staff member is below senior ops.
        NotFoundError: unknown claim.
        ConflictError: the claim isn't waiting for a garage quotation.
    """
    check_estimate_authority(staff.role)
    record = repository.get_claim(connection, claim_id)
    if record is None:
        raise NotFoundError(f"Claim {claim_id} was not found.")
    if record.status != ClaimStatus.AWAITING_GARAGE_QUOTE:
        raise ConflictError(f"{claim_id} isn't waiting for a garage quotation.")
    repository.replace_estimate(connection, claim_id, lines)
    repository.add_documents(connection, claim_id, {GARAGE_ESTIMATE_DOCUMENT})
    record_event(
        connection,
        claim_id,
        now,
        EventInput(
            actor=actor_label(staff),
            event_type="GARAGE_QUOTE_ADDED",
            public_message=messages.garage_quote_received_message(claim_id),
            internal_note=f"Garage quotation entered: {len(lines)} line(s).",
        ),
    )
    retriage(connection, claim_id, now=now, options=TriageOptions(acknowledge=False))
