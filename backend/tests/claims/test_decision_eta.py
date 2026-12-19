"""When a claim in review is likely to be decided."""

from __future__ import annotations

from datetime import timedelta

import pytest

from app.features.claims.activity import ClaimEvent
from app.features.claims.decision_eta import EtaBasis, decision_eta, review_durations
from app.features.engine import ClaimStatus
from tests.claims.factories import FILED_AT, make_event, make_record

IN_REVIEW = make_record(status=ClaimStatus.MANUAL_REVIEW)
HOURS = [timedelta(hours=hours) for hours in (2, 4, 6, 8, 30)]


def moved(claim_id: str, to_status: ClaimStatus, after_hours: int) -> ClaimEvent:
    at = FILED_AT + timedelta(hours=after_hours)
    return make_event("engine", at, claim_id=claim_id, to_status=to_status.value)


def test_times_a_review_from_entering_it_to_the_decision() -> None:
    events = [moved("A", ClaimStatus.MANUAL_REVIEW, 1), moved("A", ClaimStatus.APPROVED, 6)]

    assert review_durations(events) == [timedelta(hours=5)]


def test_an_escalated_review_counts_once_from_its_start() -> None:
    events = [
        moved("A", ClaimStatus.MANUAL_REVIEW, 0),
        moved("A", ClaimStatus.SENIOR_REVIEW, 3),
        moved("A", ClaimStatus.REJECTED, 10),
    ]

    assert review_durations(events) == [timedelta(hours=10)]


def test_waiting_for_documents_restarts_the_clock() -> None:
    events = [
        moved("A", ClaimStatus.MANUAL_REVIEW, 0),
        moved("A", ClaimStatus.DOCS_PENDING, 2),
        moved("A", ClaimStatus.MANUAL_REVIEW, 50),
        moved("A", ClaimStatus.APPROVED, 54),
        moved("A", ClaimStatus.SETTLED, 90),
    ]

    assert review_durations(events) == [timedelta(hours=4)]


def test_unfinished_and_fast_tracked_claims_are_not_reviews() -> None:
    events = [
        moved("A", ClaimStatus.MANUAL_REVIEW, 0),
        moved("B", ClaimStatus.FAST_TRACK_APPROVED, 0),
        moved("B", ClaimStatus.SETTLED, 5),
    ]

    assert review_durations(events) == []


def test_uses_the_middle_and_the_slow_end_of_past_reviews() -> None:
    eta = decision_eta(IN_REVIEW, HOURS, FILED_AT)

    assert eta is not None
    assert eta.basis == EtaBasis.HISTORY
    assert eta.expected_at == FILED_AT + timedelta(hours=6)
    assert eta.latest_at == FILED_AT + timedelta(hours=8)
    assert eta.sample_size == 5


def test_too_little_history_falls_back_to_the_48_hour_promise() -> None:
    eta = decision_eta(IN_REVIEW, HOURS[:4], FILED_AT)

    assert eta is not None
    assert eta.basis == EtaBasis.PROMISE
    assert eta.expected_at == FILED_AT + timedelta(hours=48)


@pytest.mark.parametrize(("hours", "is_overdue"), [(8, False), (9, True)])
def test_is_overdue_only_past_the_latest_time(hours: int, is_overdue: bool) -> None:
    eta = decision_eta(IN_REVIEW, HOURS, FILED_AT + timedelta(hours=hours))

    assert eta is not None
    assert eta.is_overdue is is_overdue


def test_a_recommended_rejection_looks_like_any_other_review() -> None:
    hidden = make_record(status=ClaimStatus.REJECT_RECOMMENDED)

    assert decision_eta(hidden, HOURS, FILED_AT) == decision_eta(IN_REVIEW, HOURS, FILED_AT)


@pytest.mark.parametrize(
    "status", [ClaimStatus.DOCS_PENDING, ClaimStatus.APPROVED, ClaimStatus.WITHDRAWN]
)
def test_no_eta_when_nobody_is_reviewing(status: ClaimStatus) -> None:
    assert decision_eta(make_record(status=status), HOURS, FILED_AT) is None
