"""Read and write user accounts (staff and customers share one table)."""

from __future__ import annotations

import sqlite3
import uuid
from dataclasses import dataclass
from datetime import datetime

from app.features.auth.roles import Role
from app.shared.clock import from_iso, to_iso


@dataclass(frozen=True)
class UserRecord:
    user_id: str
    email: str
    full_name: str
    role: Role
    password_hash: str
    is_active: bool
    failed_logins: int
    locked_until: datetime | None
    created_at: datetime


@dataclass(frozen=True)
class NewUser:
    email: str
    full_name: str
    role: Role
    password_hash: str
    user_id: str | None = None


def normalize_email(email: str) -> str:
    """Emails are compared without surrounding spaces or case."""
    return email.strip().lower()


def _user_from_row(row: sqlite3.Row) -> UserRecord:
    created_at = from_iso(row["created_at"])
    assert created_at is not None
    return UserRecord(
        user_id=row["user_id"],
        email=row["email"],
        full_name=row["full_name"],
        role=Role(row["role"]),
        password_hash=row["password_hash"],
        is_active=bool(row["is_active"]),
        failed_logins=row["failed_logins"],
        locked_until=from_iso(row["locked_until"]),
        created_at=created_at,
    )


def get_user(connection: sqlite3.Connection, user_id: str) -> UserRecord | None:
    row = connection.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()
    return _user_from_row(row) if row else None


def find_user_by_email(connection: sqlite3.Connection, email: str) -> UserRecord | None:
    row = connection.execute(
        "SELECT * FROM users WHERE email = ?", (normalize_email(email),)
    ).fetchone()
    return _user_from_row(row) if row else None


def insert_user(connection: sqlite3.Connection, user: NewUser, now: datetime) -> str:
    """Insert a user and return its id. Call inside a transaction."""
    user_id = user.user_id or f"U-{uuid.uuid4().hex[:12].upper()}"
    connection.execute(
        "INSERT INTO users (user_id, email, full_name, role, password_hash, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        (
            user_id,
            normalize_email(user.email),
            user.full_name.strip(),
            user.role.value,
            user.password_hash,
            to_iso(now),
        ),
    )
    return user_id


def record_failed_login(
    connection: sqlite3.Connection, user_id: str, locked_until: datetime | None
) -> None:
    connection.execute(
        "UPDATE users SET failed_logins = failed_logins + 1, locked_until = ? WHERE user_id = ?",
        (to_iso(locked_until), user_id),
    )


def clear_failed_logins(connection: sqlite3.Connection, user_id: str) -> None:
    connection.execute(
        "UPDATE users SET failed_logins = 0, locked_until = NULL WHERE user_id = ?", (user_id,)
    )


def set_password_hash(connection: sqlite3.Connection, user_id: str, password_hash: str) -> None:
    connection.execute(
        "UPDATE users SET password_hash = ? WHERE user_id = ?", (password_hash, user_id)
    )


def has_role(connection: sqlite3.Connection, role: Role) -> bool:
    row = connection.execute(
        "SELECT 1 FROM users WHERE role = ? AND is_active = 1 LIMIT 1", (role.value,)
    ).fetchone()
    return row is not None


def list_users(connection: sqlite3.Connection, role: Role) -> list[UserRecord]:
    rows = connection.execute(
        "SELECT * FROM users WHERE role = ? ORDER BY full_name, email", (role.value,)
    ).fetchall()
    return [_user_from_row(row) for row in rows]


def update_profile(
    connection: sqlite3.Connection, user_id: str, full_name: str, email: str
) -> None:
    connection.execute(
        "UPDATE users SET full_name = ?, email = ? WHERE user_id = ?",
        (full_name.strip(), normalize_email(email), user_id),
    )


def set_active(connection: sqlite3.Connection, user_id: str, active: bool) -> None:
    """Switch an account on or off. Switching on also lifts any lockout."""
    connection.execute(
        "UPDATE users SET is_active = ?, failed_logins = 0, locked_until = NULL WHERE user_id = ?",
        (int(active), user_id),
    )


def delete_user(connection: sqlite3.Connection, user_id: str) -> None:
    connection.execute("DELETE FROM users WHERE user_id = ?", (user_id,))
