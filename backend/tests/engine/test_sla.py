from datetime import datetime, timedelta

from app.features.engine import ClaimStatus, SlaActionType, evaluate_sla
from tests.engine.factories import make_sla_state

START = datetime(2026, 12, 1, 10, 0)


def actions_for(**overrides: object) -> list[SlaActionType]:
    now = overrides.pop("now")
    assert isinstance(now, datetime)
    return [action.action for action in evaluate_sla([make_sla_state(**overrides)], now)]


class TestS1Reminders:
    def test_first_reminder_exactly_72_hours_after_status_change(self) -> None:
        assert actions_for(now=START + timedelta(hours=72)) == [SlaActionType.REMINDER_SENT]

    def test_no_reminder_before_72_hours(self) -> None:
        assert actions_for(now=START + timedelta(hours=71, minutes=59)) == []

    def test_counts_from_the_last_reminder(self) -> None:
        last = START + timedelta(days=4)
        state = {"reminders_sent": 1, "last_reminder_at": last}
        assert actions_for(now=last + timedelta(hours=71), **state) == []
        assert actions_for(now=last + timedelta(hours=72), **state) == [SlaActionType.REMINDER_SENT]


class TestS2AutoClose:
    def test_closes_after_3_reminders_and_15_days(self) -> None:
        state = {"reminders_sent": 3, "last_reminder_at": START + timedelta(days=9)}
        assert actions_for(now=START + timedelta(days=15), **state) == [SlaActionType.AUTO_CLOSED]

    def test_waits_until_15_days(self) -> None:
        state = {"reminders_sent": 3, "last_reminder_at": START + timedelta(days=9)}
        assert actions_for(now=START + timedelta(days=14, hours=23), **state) == []

    def test_never_closes_before_the_third_reminder(self) -> None:
        state = {"reminders_sent": 2, "last_reminder_at": START + timedelta(days=30)}
        assert actions_for(now=START + timedelta(days=31), **state) == []


class TestS3Breach:
    def test_breach_is_strictly_over_48_hours(self) -> None:
        state = {"status": ClaimStatus.MANUAL_REVIEW}
        assert actions_for(now=START + timedelta(hours=48), **state) == []
        assert actions_for(now=START + timedelta(hours=48, minutes=1), **state) == [
            SlaActionType.SLA_BREACH
        ]

    def test_senior_review_breaches_too(self) -> None:
        state = {"status": ClaimStatus.SENIOR_REVIEW}
        assert actions_for(now=START + timedelta(days=3), **state) == [SlaActionType.SLA_BREACH]

    def test_alerts_only_once_per_stay_in_review(self) -> None:
        state = {"status": ClaimStatus.MANUAL_REVIEW, "breach_alerted": True}
        assert actions_for(now=START + timedelta(days=3), **state) == []

    def test_other_statuses_never_breach(self) -> None:
        state = {"status": ClaimStatus.CUSTOMER_CONFIRMATION_PENDING}
        assert actions_for(now=START + timedelta(days=30), **state) == []


def test_actions_are_sorted_by_claim_id() -> None:
    states = [make_sla_state(claim_id="CL-9"), make_sla_state(claim_id="CL-1")]
    actions = evaluate_sla(states, START + timedelta(days=4))
    assert [action.claim_id for action in actions] == ["CL-1", "CL-9"]
