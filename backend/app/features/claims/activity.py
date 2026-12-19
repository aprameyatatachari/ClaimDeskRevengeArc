"""Audit events, the notification outbox and claim photos."""

from __future__ import annotations

import json
import sqlite3
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from app.features.claims.photo_date import read_taken_at
from app.features.engine import ClaimStatus, Template
from app.shared.clock import from_iso, to_iso

CUSTOMER = "customer"
OPS_LEAD = "ops_lead"


@dataclass(frozen=True)
class ClaimEvent:
    event_id: int
    claim_id: str
    at: datetime
    actor: str
    event_type: str
    from_status: str | None
    to_status: str | None
    public_message: str | None
    internal_note: str | None


@dataclass(frozen=True)
class Notification:
    notification_id: int
    claim_id: str
    at: datetime
    recipient: str
    template: str
    message: str
    payload: dict[str, Any]


@dataclass(frozen=True)
class PhotoMeta:
    photo_id: int
    claim_id: str
    filename: str
    media_type: str
    size_bytes: int
    uploaded_at: datetime
    taken_at: datetime | None


@dataclass(frozen=True)
class EventInput:
    """One audit entry to record.

    ``public_message`` is shown to the customer; ``internal_note`` only to ops.
    """

    actor: str
    event_type: str
    from_status: ClaimStatus | None = None
    to_status: ClaimStatus | None = None
    public_message: str | None = None
    internal_note: str | None = None


def _timestamp(text: str) -> datetime:
    moment = from_iso(text)
    if moment is None:
        raise ValueError("missing timestamp")
    return moment


def record_event(
    connection: sqlite3.Connection, claim_id: str, at: datetime, event: EventInput
) -> None:
    connection.execute(
        "INSERT INTO claim_events (claim_id, at, actor, event_type, from_status, to_status, "
        "public_message, internal_note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (
            claim_id,
            to_iso(at),
            event.actor,
            event.event_type,
            event.from_status.value if event.from_status else None,
            event.to_status.value if event.to_status else None,
            event.public_message,
            event.internal_note,
        ),
    )


def _event_from_row(row: sqlite3.Row) -> ClaimEvent:
    return ClaimEvent(
        event_id=row["event_id"],
        claim_id=row["claim_id"],
        at=_timestamp(row["at"]),
        actor=row["actor"],
        event_type=row["event_type"],
        from_status=row["from_status"],
        to_status=row["to_status"],
        public_message=row["public_message"],
        internal_note=row["internal_note"],
    )


def list_events(connection: sqlite3.Connection, claim_id: str) -> list[ClaimEvent]:
    rows = connection.execute(
        "SELECT * FROM claim_events WHERE claim_id = ? ORDER BY at, event_id", (claim_id,)
    ).fetchall()
    return [_event_from_row(row) for row in rows]


def list_all_events(connection: sqlite3.Connection) -> list[ClaimEvent]:
    rows = connection.execute("SELECT * FROM claim_events ORDER BY at, event_id").fetchall()
    return [_event_from_row(row) for row in rows]


def queue_notification(
    connection: sqlite3.Connection,
    claim_id: str,
    at: datetime,
    template: Template,
    message: str,
    payload: dict[str, Any] | None = None,
) -> None:
    """Write one message to the outbox. SLA breaches go to the ops lead; the rest to customers."""
    recipient = OPS_LEAD if template == Template.SLA_BREACH else CUSTOMER
    connection.execute(
        "INSERT INTO notifications (claim_id, at, recipient, template, message, payload) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        (claim_id, to_iso(at), recipient, template.value, message, json.dumps(payload or {})),
    )


def _notification_from_row(row: sqlite3.Row) -> Notification:
    return Notification(
        notification_id=row["notification_id"],
        claim_id=row["claim_id"],
        at=_timestamp(row["at"]),
        recipient=row["recipient"],
        template=row["template"],
        message=row["message"],
        payload=json.loads(row["payload"]),
    )


def list_notifications(
    connection: sqlite3.Connection, claim_id: str | None = None, limit: int = 200
) -> list[Notification]:
    if claim_id is None:
        rows = connection.execute(
            "SELECT * FROM notifications ORDER BY at DESC, notification_id DESC LIMIT ?", (limit,)
        ).fetchall()
    else:
        rows = connection.execute(
            "SELECT * FROM notifications WHERE claim_id = ? "
            "ORDER BY at DESC, notification_id DESC LIMIT ?",
            (claim_id, limit),
        ).fetchall()
    return [_notification_from_row(row) for row in rows]


def save_photo(
    connection: sqlite3.Connection,
    claim_id: str,
    at: datetime,
    filename: str,
    media_type: str,
    content: bytes,
) -> int:
    taken_at = read_taken_at(content)
    cursor = connection.execute(
        "INSERT INTO claim_photos (claim_id, filename, media_type, size_bytes, content, "
        "uploaded_at, taken_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (
            claim_id,
            filename,
            media_type,
            len(content),
            content,
            to_iso(at),
            to_iso(taken_at) if taken_at else None,
        ),
    )
    return int(cursor.lastrowid or 0)


def list_photos(connection: sqlite3.Connection, claim_id: str) -> list[PhotoMeta]:
    rows = connection.execute(
        "SELECT photo_id, claim_id, filename, media_type, size_bytes, uploaded_at, "
        "taken_at FROM claim_photos WHERE claim_id = ? ORDER BY photo_id",
        (claim_id,),
    ).fetchall()
    return [
        PhotoMeta(
            photo_id=row["photo_id"],
            claim_id=row["claim_id"],
            filename=row["filename"],
            media_type=row["media_type"],
            size_bytes=row["size_bytes"],
            uploaded_at=_timestamp(row["uploaded_at"]),
            taken_at=from_iso(row["taken_at"]) if row["taken_at"] else None,
        )
        for row in rows
    ]


def read_photo(
    connection: sqlite3.Connection, claim_id: str, photo_id: int
) -> tuple[str, bytes] | None:
    """Return ``(media_type, bytes)`` for a photo that belongs to the claim."""
    row = connection.execute(
        "SELECT media_type, content FROM claim_photos WHERE claim_id = ? AND photo_id = ?",
        (claim_id, photo_id),
    ).fetchone()
    return (row["media_type"], bytes(row["content"])) if row else None
