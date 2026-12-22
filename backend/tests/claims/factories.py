"""Builders for stored claims and their events, for tests of claim-level rules."""

from __future__ import annotations

from dataclasses import replace
from datetime import date, datetime
from typing import Any

from app.features.claims.activity import ClaimEvent
from app.features.claims.repository import ClaimRecord
from app.features.engine import ClaimStatus, ClaimType, EstimateLine
from tests.engine.factories import make_declarations

FILED_AT = datetime(2026, 12, 12, 10, 0)


def make_record(**overrides: Any) -> ClaimRecord:
    """A customer-filed accident claim, fast-tracked the moment it was filed."""
    record = ClaimRecord(
        claim_id="CL-9001",
        policy_no="MP-9001",
        claim_type=ClaimType.ACCIDENT,
        incident_date=date(2026, 12, 11),
        reported_at=FILED_AT,
        garage_id="G-01",
        description="Reversed into a pole.",
        declarations=make_declarations(),
        status=ClaimStatus.FAST_TRACK_APPROVED,
        status_updated_at=FILED_AT,
        reminders_sent=0,
        last_reminder_at=None,
        breach_alerted=False,
        approved_amount_inr=6_750,
        estimated_payable_inr=6_750,
        ncb_at_stake_inr=0,
        flags=(),
        missing_documents=(),
        docs_requested_by=None,
        decision={},
        ncb_choice=None,
        source="customer",
        created_at=FILED_AT,
        first_decided_at=FILED_AT,
        documents=frozenset({"RC", "DRIVING_LICENCE", "REPAIR_ESTIMATE", "PHOTOS"}),
        estimate=(EstimateLine("Rear bumper", "plastic", 7_000),),
    )
    return replace(record, **overrides)


def make_event(actor: str, at: datetime = FILED_AT, **overrides: Any) -> ClaimEvent:
    event = ClaimEvent(
        event_id=1,
        claim_id="CL-9001",
        at=at,
        actor=actor,
        event_type="STATUS_CHANGED",
        from_status=None,
        to_status=None,
        public_message=None,
        internal_note=None,
    )
    return replace(event, **overrides)
