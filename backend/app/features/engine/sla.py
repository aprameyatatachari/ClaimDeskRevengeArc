"""SLA rules S1 to S3 (B5), evaluated against a given ``now``."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta
from enum import StrEnum

from app.features.engine.models import REVIEW_STATUSES, ClaimStatus

MAX_REMINDERS = 3
REMINDER_INTERVAL = timedelta(hours=72)
AUTO_CLOSE_AFTER = timedelta(days=15)
REVIEW_SLA = timedelta(hours=48)


class SlaActionType(StrEnum):
    REMINDER_SENT = "REMINDER_SENT"
    AUTO_CLOSED = "AUTO_CLOSED"
    SLA_BREACH = "SLA_BREACH"


@dataclass(frozen=True)
class SlaClaimState:
    claim_id: str
    status: ClaimStatus
    status_updated_at: datetime
    reminders_sent: int
    last_reminder_at: datetime | None
    breach_alerted: bool


@dataclass(frozen=True)
class SlaAction:
    claim_id: str
    action: SlaActionType
    reason: str


def next_reminder_due(state: SlaClaimState) -> datetime:
    """When S1 next sends a reminder for a DOCS_PENDING claim."""
    return (state.last_reminder_at or state.status_updated_at) + REMINDER_INTERVAL


def review_deadline(state: SlaClaimState) -> datetime:
    """When a claim in review breaches its 48-hour SLA."""
    return state.status_updated_at + REVIEW_SLA


def _evaluate_one(state: SlaClaimState, now: datetime) -> SlaAction | None:
    if state.status == ClaimStatus.DOCS_PENDING:
        if state.reminders_sent < MAX_REMINDERS and now >= next_reminder_due(state):
            reminder = state.reminders_sent + 1
            return SlaAction(
                state.claim_id,
                SlaActionType.REMINDER_SENT,
                f"S1: reminder {reminder} of {MAX_REMINDERS}, 72 hours since the last nudge.",
            )
        if (
            state.reminders_sent >= MAX_REMINDERS
            and now - state.status_updated_at >= AUTO_CLOSE_AFTER
        ):
            return SlaAction(
                state.claim_id,
                SlaActionType.AUTO_CLOSED,
                "S2: 3 reminders sent and 15 days without the documents.",
            )
        return None
    if (
        state.status in REVIEW_STATUSES
        and not state.breach_alerted
        and now - state.status_updated_at > REVIEW_SLA
    ):
        hours = int((now - state.status_updated_at).total_seconds() // 3600)
        return SlaAction(
            state.claim_id,
            SlaActionType.SLA_BREACH,
            f"S3: {hours} hours in {state.status.value}, over the 48-hour SLA.",
        )
    return None


def evaluate_sla(claims: Sequence[SlaClaimState], now: datetime) -> list[SlaAction]:
    """Return at most one action per claim, judged on the state at the start of the run."""
    actions = (_evaluate_one(state, now) for state in sorted(claims, key=lambda c: c.claim_id))
    return [action for action in actions if action is not None]
