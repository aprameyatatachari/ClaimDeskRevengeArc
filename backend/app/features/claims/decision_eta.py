"""When a claim in review is likely to be decided, judged from how long past reviews took."""

from __future__ import annotations

import math
from collections import defaultdict
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta
from enum import StrEnum

from app.features.claims.activity import ClaimEvent
from app.features.claims.repository import ClaimRecord
from app.features.engine import REVIEW_STATUSES, ClaimStatus, review_deadline

# Fewer past reviews than this say too little, so we quote the 48-hour promise instead.
MIN_SAMPLES = 5
MIDDLE_PERCENTILE = 0.5
LATEST_PERCENTILE = 0.8
# A recommended rejection is timed like any review, so the customer can't tell it apart.
AWAITING_DECISION = REVIEW_STATUSES | {ClaimStatus.REJECT_RECOMMENDED}
DECIDED = frozenset({ClaimStatus.APPROVED, ClaimStatus.REJECTED, ClaimStatus.SETTLED})


class EtaBasis(StrEnum):
    HISTORY = "history"
    PROMISE = "promise"


@dataclass(frozen=True)
class DecisionEta:
    """``expected_at`` is when half of past reviews were done, ``latest_at`` when 8 in 10 were."""

    expected_at: datetime
    latest_at: datetime
    basis: EtaBasis
    sample_size: int
    is_overdue: bool


def review_durations(events: Iterable[ClaimEvent]) -> list[timedelta]:
    """How long each finished review took, from first entering review to the decision.

    A claim that leaves review undecided (documents requested, withdrawn) doesn't count, and
    its clock starts again when it returns.
    """
    by_claim: dict[str, list[ClaimEvent]] = defaultdict(list)
    for event in events:
        by_claim[event.claim_id].append(event)

    durations: list[timedelta] = []
    for claim_events in by_claim.values():
        started: datetime | None = None
        for event in sorted(claim_events, key=lambda item: (item.at, item.event_id)):
            if event.to_status is None:
                continue
            if event.to_status in AWAITING_DECISION:
                started = started or event.at
                continue
            if started is not None and event.to_status in DECIDED:
                durations.append(event.at - started)
            started = None
    return durations


def _percentile(ordered: Sequence[timedelta], share: float) -> timedelta:
    return ordered[math.ceil(share * len(ordered)) - 1]


def decision_eta(
    record: ClaimRecord, durations: Sequence[timedelta], now: datetime
) -> DecisionEta | None:
    """The likely decision time for a claim in review, or None when nobody is reviewing it."""
    if record.status not in AWAITING_DECISION:
        return None
    if len(durations) < MIN_SAMPLES:
        deadline = review_deadline(record.to_sla_state())
        return DecisionEta(deadline, deadline, EtaBasis.PROMISE, len(durations), now > deadline)
    ordered = sorted(durations)
    started = record.status_updated_at
    latest = started + _percentile(ordered, LATEST_PERCENTILE)
    return DecisionEta(
        expected_at=started + _percentile(ordered, MIDDLE_PERCENTILE),
        latest_at=latest,
        basis=EtaBasis.HISTORY,
        sample_size=len(ordered),
        is_overdue=now > latest,
    )
