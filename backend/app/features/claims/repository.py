"""SQL for claims and everything attached to them. No business rules live here."""

from __future__ import annotations

import json
import sqlite3
from dataclasses import dataclass
from datetime import date, datetime
from typing import Any

from app.features.engine import (
    ClaimInput,
    ClaimStatus,
    ClaimType,
    Declarations,
    EstimateLine,
    PriorClaim,
    SlaClaimState,
)
from app.shared.clock import from_iso, to_iso

CLAIM_ID_PREFIX = "CL-"
FIRST_GENERATED_NUMBER = 1


@dataclass(frozen=True)
class ClaimRecord:
    """A stored claim with its documents and estimate lines."""

    claim_id: str
    policy_no: str
    claim_type: ClaimType
    incident_date: date
    reported_at: datetime
    garage_id: str | None
    description: str
    declarations: Declarations
    status: ClaimStatus
    status_updated_at: datetime
    reminders_sent: int
    last_reminder_at: datetime | None
    breach_alerted: bool
    approved_amount_inr: int | None
    estimated_payable_inr: int
    ncb_at_stake_inr: int
    flags: tuple[str, ...]
    missing_documents: tuple[str, ...]
    docs_requested_by: str | None
    decision: dict[str, Any]
    ncb_choice: str | None
    source: str
    created_at: datetime
    first_decided_at: datetime | None
    documents: frozenset[str]
    estimate: tuple[EstimateLine, ...]
    # Set while the claim waits in SENIOR_REVIEW: what ops asked the senior to look at.
    escalation_tag: str | None = None

    def to_engine_input(self) -> ClaimInput:
        return ClaimInput(
            claim_id=self.claim_id,
            claim_type=self.claim_type,
            incident_date=self.incident_date,
            reported_at=self.reported_at,
            declarations=self.declarations,
            documents_submitted=self.documents,
            estimate=self.estimate,
        )

    def to_sla_state(self) -> SlaClaimState:
        return SlaClaimState(
            claim_id=self.claim_id,
            status=self.status,
            status_updated_at=self.status_updated_at,
            reminders_sent=self.reminders_sent,
            last_reminder_at=self.last_reminder_at,
            breach_alerted=self.breach_alerted,
        )


def _required(moment: datetime | None) -> datetime:
    if moment is None:
        raise ValueError("expected a timestamp")
    return moment


def _record_from_row(
    row: sqlite3.Row, documents: frozenset[str], estimate: tuple[EstimateLine, ...]
) -> ClaimRecord:
    return ClaimRecord(
        claim_id=row["claim_id"],
        policy_no=row["policy_no"],
        claim_type=ClaimType(row["claim_type"]),
        incident_date=date.fromisoformat(row["incident_date"]),
        reported_at=_required(from_iso(row["reported_at"])),
        garage_id=row["garage_id"],
        description=row["description"],
        declarations=Declarations(
            driver_had_valid_licence=bool(row["driver_had_valid_licence"]),
            alcohol_involved=bool(row["alcohol_involved"]),
            commercial_use=bool(row["commercial_use"]),
            cause=row["cause"],
        ),
        status=ClaimStatus(row["status"]),
        status_updated_at=_required(from_iso(row["status_updated_at"])),
        reminders_sent=row["reminders_sent"],
        last_reminder_at=from_iso(row["last_reminder_at"]),
        breach_alerted=bool(row["breach_alerted"]),
        approved_amount_inr=row["approved_amount_inr"],
        estimated_payable_inr=row["estimated_payable_inr"],
        ncb_at_stake_inr=row["ncb_at_stake_inr"],
        flags=tuple(json.loads(row["flags"])),
        missing_documents=tuple(json.loads(row["missing_documents"])),
        docs_requested_by=row["docs_requested_by"],
        decision=json.loads(row["decision"]),
        ncb_choice=row["ncb_choice"],
        source=row["source"],
        created_at=_required(from_iso(row["created_at"])),
        first_decided_at=from_iso(row["first_decided_at"]),
        documents=documents,
        estimate=estimate,
        escalation_tag=row["escalation_tag"],
    )


def _documents_by_claim(
    connection: sqlite3.Connection, claim_ids: list[str] | None
) -> dict[str, set[str]]:
    query = "SELECT claim_id, doc_type FROM claim_documents"
    params: list[str] = []
    if claim_ids is not None:
        query += f" WHERE claim_id IN ({','.join('?' * len(claim_ids))})"
        params = claim_ids
    result: dict[str, set[str]] = {}
    for row in connection.execute(query, params):
        result.setdefault(row["claim_id"], set()).add(row["doc_type"])
    return result


def _lines_by_claim(
    connection: sqlite3.Connection, claim_ids: list[str] | None
) -> dict[str, list[EstimateLine]]:
    query = "SELECT claim_id, item, part_type, amount_inr FROM estimate_lines"
    params: list[str] = []
    if claim_ids is not None:
        query += f" WHERE claim_id IN ({','.join('?' * len(claim_ids))})"
        params = claim_ids
    result: dict[str, list[EstimateLine]] = {}
    for row in connection.execute(query + " ORDER BY claim_id, position", params):
        line = EstimateLine(row["item"], row["part_type"], row["amount_inr"])
        result.setdefault(row["claim_id"], []).append(line)
    return result


def _hydrate(connection: sqlite3.Connection, rows: list[sqlite3.Row]) -> list[ClaimRecord]:
    if not rows:
        return []
    ids = [row["claim_id"] for row in rows]
    documents = _documents_by_claim(connection, ids)
    lines = _lines_by_claim(connection, ids)
    return [
        _record_from_row(
            row,
            frozenset(documents.get(row["claim_id"], set())),
            tuple(lines.get(row["claim_id"], [])),
        )
        for row in rows
    ]


def get_claim(connection: sqlite3.Connection, claim_id: str) -> ClaimRecord | None:
    row = connection.execute("SELECT * FROM claims WHERE claim_id = ?", (claim_id,)).fetchone()
    return _hydrate(connection, [row])[0] if row else None


def list_claims(connection: sqlite3.Connection, policy_no: str | None = None) -> list[ClaimRecord]:
    """Every claim, or every claim on one policy, newest report first."""
    if policy_no is None:
        rows = connection.execute("SELECT * FROM claims ORDER BY reported_at DESC").fetchall()
    else:
        rows = connection.execute(
            "SELECT * FROM claims WHERE policy_no = ? ORDER BY reported_at DESC", (policy_no,)
        ).fetchall()
    return _hydrate(connection, rows)


def list_prior_claims(connection: sqlite3.Connection, policy_no: str) -> list[PriorClaim]:
    rows = connection.execute(
        "SELECT claim_id, incident_date, status FROM claims WHERE policy_no = ?", (policy_no,)
    ).fetchall()
    return [
        PriorClaim(
            row["claim_id"], date.fromisoformat(row["incident_date"]), ClaimStatus(row["status"])
        )
        for row in rows
    ]


def claim_exists(connection: sqlite3.Connection, claim_id: str) -> bool:
    row = connection.execute("SELECT 1 FROM claims WHERE claim_id = ?", (claim_id,)).fetchone()
    return row is not None


def next_claim_id(connection: sqlite3.Connection) -> str:
    """The next free CL-NNNN id, above every existing CL- id (Part D3.10)."""
    highest = FIRST_GENERATED_NUMBER - 1
    for row in connection.execute("SELECT claim_id FROM claims WHERE claim_id LIKE 'CL-%'"):
        suffix = row["claim_id"][len(CLAIM_ID_PREFIX) :]
        if suffix.isdigit():
            highest = max(highest, int(suffix))
    return f"{CLAIM_ID_PREFIX}{highest + 1:04d}"


def insert_claim(connection: sqlite3.Connection, values: dict[str, Any]) -> None:
    """Insert a claim row. ``values`` holds column names; JSON columns as Python values."""
    row = _serialise(values)
    columns = ", ".join(row)
    placeholders = ", ".join("?" * len(row))
    connection.execute(
        f"INSERT INTO claims ({columns}) VALUES ({placeholders})", list(row.values())
    )


def update_claim(connection: sqlite3.Connection, claim_id: str, values: dict[str, Any]) -> None:
    row = _serialise(values)
    assignments = ", ".join(f"{column} = ?" for column in row)
    connection.execute(
        f"UPDATE claims SET {assignments} WHERE claim_id = ?", [*row.values(), claim_id]
    )


JSON_COLUMNS = frozenset({"flags", "missing_documents", "decision"})


def _serialise(values: dict[str, Any]) -> dict[str, Any]:
    row: dict[str, Any] = {}
    for column, value in values.items():
        if column in JSON_COLUMNS:
            row[column] = json.dumps(value)
        elif isinstance(value, datetime):
            row[column] = to_iso(value)
        elif isinstance(value, date):
            row[column] = value.isoformat()
        elif isinstance(value, bool):
            row[column] = int(value)
        else:
            row[column] = value
    return row


def add_documents(connection: sqlite3.Connection, claim_id: str, doc_types: set[str]) -> None:
    connection.executemany(
        "INSERT OR IGNORE INTO claim_documents (claim_id, doc_type) VALUES (?, ?)",
        [(claim_id, doc) for doc in sorted(doc_types)],
    )


def replace_estimate(
    connection: sqlite3.Connection, claim_id: str, lines: tuple[EstimateLine, ...]
) -> None:
    connection.execute("DELETE FROM estimate_lines WHERE claim_id = ?", (claim_id,))
    connection.executemany(
        "INSERT INTO estimate_lines (claim_id, position, item, part_type, amount_inr) "
        "VALUES (?, ?, ?, ?, ?)",
        [
            (claim_id, position, line.item, line.part_type, line.amount_inr)
            for position, line in enumerate(lines, start=1)
        ],
    )
