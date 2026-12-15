"""Create the first accounts: demo accounts in demo mode, or one admin from the environment."""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Any

from app.config.settings import Settings
from app.features.auth import repository
from app.features.auth.passwords import MIN_PASSWORD_LENGTH, hash_password
from app.features.auth.repository import NewUser
from app.features.auth.roles import Role, is_staff
from app.shared.clock import now_ist

USERS_FILE = "users.json"


class AccountSeedError(RuntimeError):
    """users.json or the admin settings are unusable. Nothing was created."""


def _read_users_file(data_dir: Path) -> dict[str, Any]:
    path = data_dir / USERS_FILE
    try:
        content: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise AccountSeedError(f"Can't read {path}: {error}") from error
    return content


def load_demo_users(connection: sqlite3.Connection, data_dir: Path) -> int:
    """Insert the demo staff from users.json. Returns how many. Call inside a transaction.

    The file holds a precomputed hash, so seeding stays fast and no password is stored
    in plain text.
    """
    content = _read_users_file(data_dir)
    password_hash = content["demo_password_hash"]
    now = now_ist()
    staff = content.get("staff", [])
    for entry in staff:
        role = Role(entry["role"])
        if not is_staff(role):
            raise AccountSeedError(f"{entry['email']} is listed as staff with role {role}.")
        repository.insert_user(
            connection,
            NewUser(
                user_id=entry["user_id"],
                email=entry["email"],
                full_name=entry["full_name"],
                role=role,
                password_hash=password_hash,
            ),
            now,
        )
    return len(staff)


def create_bootstrap_admin(connection: sqlite3.Connection, settings: Settings) -> bool:
    """Create the admin named in the environment when there is no admin yet.

    Outside demo mode this is how the first administrator gets in. Returns True when
    an account was created. Call inside a transaction.

    Raises:
        AccountSeedError: only one of the two settings is set, or the password is too short.
    """
    email, password = settings.admin_email, settings.admin_password
    if not email and not password:
        return False
    if not email or not password:
        raise AccountSeedError("Set both CLAIMDESK_ADMIN_EMAIL and CLAIMDESK_ADMIN_PASSWORD.")
    if len(password) < MIN_PASSWORD_LENGTH:
        raise AccountSeedError(
            f"CLAIMDESK_ADMIN_PASSWORD must be at least {MIN_PASSWORD_LENGTH} characters."
        )
    if repository.has_role(connection, Role.ADMIN) or repository.find_user_by_email(
        connection, email
    ):
        return False
    repository.insert_user(
        connection,
        NewUser(
            email=email,
            full_name="Administrator",
            role=Role.ADMIN,
            password_hash=hash_password(password),
        ),
        now_ist(),
    )
    return True
