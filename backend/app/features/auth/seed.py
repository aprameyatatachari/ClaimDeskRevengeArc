"""Create the first accounts: demo accounts in demo mode, or one admin from the environment."""

from __future__ import annotations

import json
import logging
import sqlite3
from pathlib import Path
from typing import Any

from app.config.settings import Settings
from app.features.auth import repository
from app.features.auth.passwords import MIN_PASSWORD_LENGTH, hash_password
from app.features.auth.repository import NewUser
from app.features.auth.roles import Role, is_staff
from app.features.customer_session import repository as customer_accounts
from app.features.reference import repository as reference
from app.shared.clock import now_ist

USERS_FILE = "users.json"

logger = logging.getLogger("claimdesk")


class AccountSeedError(RuntimeError):
    """users.json or the admin settings are unusable. Nothing was created."""


def _read_users_file(data_dir: Path) -> dict[str, Any]:
    path = data_dir / USERS_FILE
    try:
        content: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise AccountSeedError(f"Can't read {path}: {error}") from error
    return content


def _demo_accounts(content: dict[str, Any]) -> list[tuple[NewUser, list[str]]]:
    password_hash = content["demo_password_hash"]
    accounts: list[tuple[NewUser, list[str]]] = []
    for entry in content.get("staff", []):
        role = Role(entry["role"])
        if not is_staff(role):
            raise AccountSeedError(f"{entry['email']} is listed as staff with role {role}.")
        accounts.append((_new_user(entry, role, password_hash), []))
    for entry in content.get("customers", []):
        accounts.append((_new_user(entry, Role.CUSTOMER, password_hash), entry["policies"]))
    return accounts


def _new_user(entry: dict[str, Any], role: Role, password_hash: str) -> NewUser:
    return NewUser(
        user_id=entry["user_id"],
        email=entry["email"],
        full_name=entry["full_name"],
        role=role,
        password_hash=password_hash,
    )


def load_demo_users(connection: sqlite3.Connection, data_dir: Path) -> int:
    """Add the demo staff and customers from users.json that are missing.

    Returns how many accounts were created. Accounts whose email already exists are
    left alone, a policy already held by another account is not moved, and a policy
    missing from the database is skipped with a warning, so this is safe on every start.
    Call inside a transaction, after the policies are loaded.

    The file holds a precomputed hash, so seeding stays fast and no password is stored
    in plain text.
    """
    created = 0
    now = now_ist()
    for user, policies in _demo_accounts(_read_users_file(data_dir)):
        if repository.find_user_by_email(connection, user.email):
            continue
        user_id = repository.insert_user(connection, user, now)
        created += 1
        for policy_no in policies:
            _link_demo_policy(connection, user_id, policy_no)
    return created


def _link_demo_policy(connection: sqlite3.Connection, user_id: str, policy_no: str) -> None:
    # The seed only loads policies into an empty database, so one created before a
    # policy was added to policies.json lacks it. Starting without the link beats
    # refusing to start; resetting the demo data brings the policy in.
    if reference.get_policy(connection, policy_no) is None:
        logger.warning("Demo policy %s is not in the database; not linking it", policy_no)
        return
    if customer_accounts.owner_of(connection, policy_no) is None:
        customer_accounts.link_policy(connection, user_id, policy_no)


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
