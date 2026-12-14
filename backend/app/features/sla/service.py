"""Apply the SLA rules (B5) to stored claims and record what was done."""

from __future__ import annotations

import sqlite3
from datetime import datetime

from app.features.claims import messages, repository
from app.features.claims.activity import EventInput, queue_notification, record_event
from app.features.claims.repository import ClaimRecord
from app.features.engine import (
    ClaimStatus,
    SlaAction,
    SlaActionType,
    Template,
    evaluate_sla,
)
from app.shared.database import transaction

SLA_ACTOR = "sla_job"


def _send_reminder(connection: sqlite3.Connection, record: ClaimRecord, now: datetime) -> None:
    number = record.reminders_sent + 1
    repository.update_claim(
        connection, record.claim_id, {"reminders_sent": number, "last_reminder_at": now}
    )
    text = messages.reminder_message(record.claim_id, record.missing_documents, number)
    queue_notification(
        connection,
        record.claim_id,
        now,
        Template.REMINDER,
        text,
        {"reminder_number": number, "missing_documents": list(record.missing_documents)},
    )
    record_event(
        connection,
        record.claim_id,
        now,
        EventInput(actor=SLA_ACTOR, event_type="REMINDER_SENT", public_message=text),
    )


def _auto_close(connection: sqlite3.Connection, record: ClaimRecord, now: datetime) -> None:
    repository.update_claim(
        connection,
        record.claim_id,
        {"status": ClaimStatus.AUTO_CLOSED.value, "status_updated_at": now},
    )
    text = messages.auto_closed_message(record.claim_id)
    queue_notification(connection, record.claim_id, now, Template.AUTO_CLOSED, text)
    record_event(
        connection,
        record.claim_id,
        now,
        EventInput(
            actor=SLA_ACTOR,
            event_type="AUTO_CLOSED",
            from_status=record.status,
            to_status=ClaimStatus.AUTO_CLOSED,
            public_message=messages.timeline_message(ClaimStatus.AUTO_CLOSED),
        ),
    )


def _alert_breach(connection: sqlite3.Connection, record: ClaimRecord, now: datetime) -> None:
    hours = int((now - record.status_updated_at).total_seconds() // 3600)
    repository.update_claim(connection, record.claim_id, {"breach_alerted": True})
    text = messages.sla_breach_message(record.claim_id, record.status, hours)
    queue_notification(
        connection, record.claim_id, now, Template.SLA_BREACH, text, {"hours_in_status": hours}
    )
    record_event(
        connection,
        record.claim_id,
        now,
        EventInput(actor=SLA_ACTOR, event_type="SLA_BREACH", internal_note=text),
    )


HANDLERS = {
    SlaActionType.REMINDER_SENT: _send_reminder,
    SlaActionType.AUTO_CLOSED: _auto_close,
    SlaActionType.SLA_BREACH: _alert_breach,
}


def run_sla_job(connection: sqlite3.Connection, now: datetime) -> list[SlaAction]:
    """Evaluate every claim at ``now`` and apply the actions in one transaction."""
    with transaction(connection):
        records = {record.claim_id: record for record in repository.list_claims(connection)}
        actions = evaluate_sla([record.to_sla_state() for record in records.values()], now)
        for action in actions:
            HANDLERS[action.action](connection, records[action.claim_id], now)
    return actions
