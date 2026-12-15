"""Which policies belong to which customer account."""

from __future__ import annotations

import sqlite3


def link_policy(connection: sqlite3.Connection, user_id: str, policy_no: str) -> None:
    """Attach a policy to a customer account. Call inside a transaction."""
    connection.execute(
        "INSERT INTO customer_policies (policy_no, user_id) VALUES (?, ?)", (policy_no, user_id)
    )


def unlink_policy(connection: sqlite3.Connection, user_id: str, policy_no: str) -> bool:
    """Detach a policy from an account. Returns False when it wasn't linked to it."""
    cursor = connection.execute(
        "DELETE FROM customer_policies WHERE policy_no = ? AND user_id = ?", (policy_no, user_id)
    )
    return cursor.rowcount > 0


def policies_of(connection: sqlite3.Connection, user_id: str) -> list[str]:
    """The account's policy numbers, in a stable order."""
    rows = connection.execute(
        "SELECT policy_no FROM customer_policies WHERE user_id = ? ORDER BY policy_no", (user_id,)
    ).fetchall()
    return [row["policy_no"] for row in rows]


def owner_of(connection: sqlite3.Connection, policy_no: str) -> str | None:
    """The user id of the account holding this policy, if any."""
    row = connection.execute(
        "SELECT user_id FROM customer_policies WHERE policy_no = ?", (policy_no,)
    ).fetchone()
    return row["user_id"] if row else None
