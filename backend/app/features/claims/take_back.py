"""Taking a claim back to edit it, in the first minutes after filing.

Triage runs the moment a claim is filed, so "undo" can't stop it. Instead, for a short window
and only while no staff member has touched the claim, the customer may take it back: the claim
is withdrawn (it stays in the audit trail) and the answers reopen in the filing form.
"""

from __future__ import annotations

from collections.abc import Iterable
from datetime import datetime, timedelta
from typing import Any

from app.features.claims.activity import ClaimEvent
from app.features.claims.repository import ClaimRecord
from app.features.engine import TERMINAL_STATUSES

TAKE_BACK_WINDOW = timedelta(minutes=10)
CUSTOMER_SOURCE = "customer"
# Everyone who writes events without being a person on the claims desk.
AUTOMATED_ACTORS = frozenset({"customer", "engine", "sla_job", "copilot", "api", "seed"})


def take_back_deadline(record: ClaimRecord) -> datetime:
    """The last moment the customer may take this claim back."""
    return record.reported_at + TAKE_BACK_WINDOW


def touched_by_staff(events: Iterable[ClaimEvent]) -> bool:
    """True once any staff member has acted on the claim."""
    return any(event.actor not in AUTOMATED_ACTORS for event in events)


def can_take_back(record: ClaimRecord, events: Iterable[ClaimEvent], now: datetime) -> bool:
    """Whether the customer may still take this claim back to edit it.

    Only claims the customer filed in the app, still open, within the window, and not yet
    handled by anyone on the claims desk.
    """
    return (
        record.source == CUSTOMER_SOURCE
        and record.status not in TERMINAL_STATUSES
        and now <= take_back_deadline(record)
        and not touched_by_staff(events)
    )


def draft_view(record: ClaimRecord) -> dict[str, Any]:
    """The claim's answers in the shape the filing form sends, to reopen them there."""
    declarations = record.declarations
    return {
        "claim_type": record.claim_type.value,
        "incident_date": record.incident_date.isoformat(),
        "garage_id": record.garage_id,
        "description": record.description,
        "declarations": {
            "driver_had_valid_licence": declarations.driver_had_valid_licence,
            "alcohol_involved": declarations.alcohol_involved,
            "commercial_use": declarations.commercial_use,
            "cause": declarations.cause,
        },
        "documents_submitted": sorted(record.documents - {"PHOTOS"}),
        "estimate": [
            {"item": line.item, "part_type": line.part_type, "amount_inr": line.amount_inr}
            for line in record.estimate
        ],
    }
