"""SQLite connection handling and schema.

One file holds everything (claims, photos, audit events, outbox, accounts) so a change and its
audit record always commit together, and reset can restore the seed in one step.
"""

from __future__ import annotations

import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS policies (
    policy_no TEXT PRIMARY KEY,
    holder_first_name TEXT NOT NULL,
    city TEXT NOT NULL,
    make_model TEXT NOT NULL,
    reg_no TEXT NOT NULL,
    reg_no_normalized TEXT NOT NULL,
    first_registration_date TEXT NOT NULL,
    idv_inr INTEGER NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    zero_dep_addon INTEGER NOT NULL,
    ncb_percent INTEGER NOT NULL,
    base_od_premium_inr INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_policies_lookup ON policies (policy_no, reg_no_normalized);

CREATE TABLE IF NOT EXISTS garages (
    garage_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    network INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS claims (
    claim_id TEXT PRIMARY KEY,
    policy_no TEXT NOT NULL REFERENCES policies (policy_no),
    claim_type TEXT NOT NULL,
    incident_date TEXT NOT NULL,
    reported_at TEXT NOT NULL,
    garage_id TEXT REFERENCES garages (garage_id),
    description TEXT NOT NULL DEFAULT '',
    driver_had_valid_licence INTEGER NOT NULL,
    alcohol_involved INTEGER NOT NULL,
    commercial_use INTEGER NOT NULL,
    cause TEXT NOT NULL,
    status TEXT NOT NULL,
    status_updated_at TEXT NOT NULL,
    reminders_sent INTEGER NOT NULL DEFAULT 0,
    last_reminder_at TEXT,
    breach_alerted INTEGER NOT NULL DEFAULT 0,
    approved_amount_inr INTEGER,
    estimated_payable_inr INTEGER NOT NULL DEFAULT 0,
    ncb_at_stake_inr INTEGER NOT NULL DEFAULT 0,
    flags TEXT NOT NULL DEFAULT '[]',
    missing_documents TEXT NOT NULL DEFAULT '[]',
    docs_requested_by TEXT,
    decision TEXT NOT NULL DEFAULT '{}',
    ncb_choice TEXT,
    source TEXT NOT NULL,
    created_at TEXT NOT NULL,
    first_decided_at TEXT
);
CREATE INDEX IF NOT EXISTS ix_claims_queue ON claims (status, reported_at);
CREATE INDEX IF NOT EXISTS ix_claims_policy ON claims (policy_no, incident_date);

CREATE TABLE IF NOT EXISTS claim_documents (
    claim_id TEXT NOT NULL REFERENCES claims (claim_id) ON DELETE CASCADE,
    doc_type TEXT NOT NULL,
    PRIMARY KEY (claim_id, doc_type)
);

CREATE TABLE IF NOT EXISTS estimate_lines (
    claim_id TEXT NOT NULL REFERENCES claims (claim_id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    item TEXT NOT NULL,
    part_type TEXT NOT NULL,
    amount_inr INTEGER NOT NULL,
    PRIMARY KEY (claim_id, position)
);

CREATE TABLE IF NOT EXISTS claim_photos (
    photo_id INTEGER PRIMARY KEY AUTOINCREMENT,
    claim_id TEXT NOT NULL REFERENCES claims (claim_id) ON DELETE CASCADE,
    filename TEXT NOT NULL,
    media_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    content BLOB NOT NULL,
    uploaded_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_photos_claim ON claim_photos (claim_id);

CREATE TABLE IF NOT EXISTS claim_events (
    event_id INTEGER PRIMARY KEY AUTOINCREMENT,
    claim_id TEXT NOT NULL REFERENCES claims (claim_id) ON DELETE CASCADE,
    at TEXT NOT NULL,
    actor TEXT NOT NULL,
    event_type TEXT NOT NULL,
    from_status TEXT,
    to_status TEXT,
    public_message TEXT,
    internal_note TEXT
);
CREATE INDEX IF NOT EXISTS ix_events_claim ON claim_events (claim_id, at);

CREATE TABLE IF NOT EXISTS notifications (
    notification_id INTEGER PRIMARY KEY AUTOINCREMENT,
    claim_id TEXT NOT NULL REFERENCES claims (claim_id) ON DELETE CASCADE,
    at TEXT NOT NULL,
    recipient TEXT NOT NULL,
    template TEXT NOT NULL,
    message TEXT NOT NULL,
    payload TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS ix_notifications_claim ON notifications (claim_id, at);

CREATE TABLE IF NOT EXISTS agent_conversations (
    conversation_id TEXT PRIMARY KEY,
    agent TEXT NOT NULL,
    owner TEXT NOT NULL,
    claim_id TEXT,
    messages TEXT NOT NULL,
    tool_calls TEXT NOT NULL,
    result TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_agent_conversations_claim ON agent_conversations (claim_id);

CREATE TABLE IF NOT EXISTS users (
    user_id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    failed_logins INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT,
    created_at TEXT NOT NULL
);

-- A policy belongs to at most one customer account; an account can hold several.
CREATE TABLE IF NOT EXISTS customer_policies (
    policy_no TEXT PRIMARY KEY REFERENCES policies (policy_no) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users (user_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_customer_policies_user ON customer_policies (user_id);

CREATE TABLE IF NOT EXISTS claim_ratings (
    claim_id TEXT PRIMARY KEY REFERENCES claims (claim_id) ON DELETE CASCADE,
    score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5),
    comment TEXT NOT NULL DEFAULT '',
    rated_at TEXT NOT NULL
);
"""

# Changes to tables that already exist, by the schema version they bring a database to.
# SCHEMA above is version 1 plus new tables; never edit a migration once released.
MIGRATIONS: dict[int, tuple[str, ...]] = {
    2: ("ALTER TABLE claims ADD COLUMN escalation_tag TEXT",),
    # A removed garage stays for the claims that used it but is no longer offered.
    3: ("ALTER TABLE garages ADD COLUMN active INTEGER NOT NULL DEFAULT 1",),
    # The camera's own time, read once at upload. Photos uploaded before this stay unknown.
    4: ("ALTER TABLE claim_photos ADD COLUMN taken_at TEXT",),
}
SCHEMA_VERSION = max(MIGRATIONS)

DATA_TABLES = (
    "customer_policies",
    "users",
    "agent_conversations",
    "notifications",
    "claim_events",
    "claim_photos",
    "claim_ratings",
    "estimate_lines",
    "claim_documents",
    "claims",
    "garages",
    "policies",
)


def connect(path: Path) -> sqlite3.Connection:
    """Open a connection with foreign keys on and rows addressable by column name."""
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA journal_mode = WAL")
    connection.execute("PRAGMA busy_timeout = 5000")
    return connection


def create_schema(connection: sqlite3.Connection) -> None:
    """Create every table and index if missing, then apply migrations not yet applied."""
    connection.executescript(SCHEMA)
    current = int(connection.execute("PRAGMA user_version").fetchone()[0])
    for version in sorted(MIGRATIONS):
        if version <= current:
            continue
        with transaction(connection):
            for statement in MIGRATIONS[version]:
                connection.execute(statement)
            connection.execute(f"PRAGMA user_version = {version}")


def is_empty(connection: sqlite3.Connection) -> bool:
    """True when the database has never been seeded."""
    row = connection.execute("SELECT COUNT(*) FROM policies").fetchone()
    return int(row[0]) == 0


@contextmanager
def transaction(connection: sqlite3.Connection) -> Iterator[sqlite3.Connection]:
    """Run the block in one write transaction; roll back on any error."""
    connection.execute("BEGIN IMMEDIATE")
    try:
        yield connection
    except BaseException:
        connection.execute("ROLLBACK")
        raise
    connection.execute("COMMIT")
