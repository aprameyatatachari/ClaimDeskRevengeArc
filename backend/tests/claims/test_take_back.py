"""When a customer may take a just-filed claim back to edit it."""

from __future__ import annotations

from datetime import timedelta

from app.features.claims.take_back import can_take_back, draft_view, take_back_deadline
from app.features.engine import ClaimStatus
from tests.claims.factories import FILED_AT, make_event, make_record

ENGINE_ONLY = [make_event("engine")]


def test_allows_taking_back_right_after_filing() -> None:
    assert can_take_back(make_record(), ENGINE_ONLY, FILED_AT + timedelta(minutes=1))


def test_allows_taking_back_at_exactly_ten_minutes() -> None:
    assert can_take_back(make_record(), ENGINE_ONLY, FILED_AT + timedelta(minutes=10))


def test_refuses_after_ten_minutes() -> None:
    late = FILED_AT + timedelta(minutes=10, seconds=1)
    assert not can_take_back(make_record(), ENGINE_ONLY, late)


def test_refuses_once_staff_have_acted() -> None:
    events = [*ENGINE_ONLY, make_event("Rohan Iyer (senior ops)")]
    assert not can_take_back(make_record(), events, FILED_AT + timedelta(minutes=2))


def test_the_customers_own_actions_do_not_block_it() -> None:
    events = [*ENGINE_ONLY, make_event("customer"), make_event("copilot")]
    assert can_take_back(make_record(), events, FILED_AT + timedelta(minutes=2))


def test_refuses_closed_claims() -> None:
    record = make_record(status=ClaimStatus.WITHDRAWN)
    assert not can_take_back(record, ENGINE_ONLY, FILED_AT + timedelta(minutes=1))


def test_refuses_claims_not_filed_by_the_customer() -> None:
    record = make_record(source="api")
    assert not can_take_back(record, ENGINE_ONLY, FILED_AT + timedelta(minutes=1))


def test_deadline_is_ten_minutes_after_reporting() -> None:
    assert take_back_deadline(make_record()) == FILED_AT + timedelta(minutes=10)


def test_draft_leaves_out_photos_which_travel_as_files() -> None:
    draft = draft_view(make_record())
    assert "PHOTOS" not in draft["documents_submitted"]
    assert draft["estimate"] == [
        {"item": "Rear bumper", "part_type": "plastic", "amount_inr": 7_000}
    ]
    assert draft["declarations"]["cause"] == "collision"
