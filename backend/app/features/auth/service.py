"""Sign-in checks shared by staff and customers."""

from __future__ import annotations

import sqlite3
from collections.abc import Callable
from datetime import datetime, timedelta

from app.features.auth import repository
from app.features.auth.passwords import hash_password, needs_rehash, verify_password
from app.features.auth.repository import UserRecord
from app.features.auth.roles import Role
from app.shared.database import transaction
from app.shared.errors import UnauthorizedError

MAX_FAILED_LOGINS = 5
LOCKOUT = timedelta(minutes=15)
WRONG_CREDENTIALS = "That email and password don't match an account."


def authenticate(
    connection: sqlite3.Connection,
    email: str,
    password: str,
    now: datetime,
    allowed: Callable[[Role], bool],
) -> UserRecord:
    """Return the account for this email and password.

    The same message covers an unknown email, a wrong password and an account of the
    wrong kind, so sign-in never reveals which accounts exist. After
    ``MAX_FAILED_LOGINS`` wrong passwords in a row the account is locked for ``LOCKOUT``.

    Raises:
        UnauthorizedError: the credentials don't match an active, allowed account.
    """
    user = repository.find_user_by_email(connection, email)
    matches = verify_password(user.password_hash if user else None, password)
    if user is None or not allowed(user.role):
        raise UnauthorizedError(WRONG_CREDENTIALS)
    if user.locked_until and user.locked_until > now:
        raise UnauthorizedError("Too many wrong passwords. Try again in 15 minutes.")
    with transaction(connection):
        if not matches:
            _count_failure(connection, user, now)
        else:
            repository.clear_failed_logins(connection, user.user_id)
            if needs_rehash(user.password_hash):
                repository.set_password_hash(connection, user.user_id, hash_password(password))
    if not matches:
        raise UnauthorizedError(WRONG_CREDENTIALS)
    if not user.is_active:
        raise UnauthorizedError("This account is switched off. Ask an administrator.")
    return user


def _count_failure(connection: sqlite3.Connection, user: UserRecord, now: datetime) -> None:
    # An expired lock starts a fresh count, so one old lock doesn't relock on the next slip.
    failures = 0 if user.locked_until else user.failed_logins
    if user.locked_until:
        repository.clear_failed_logins(connection, user.user_id)
    locked_until = now + LOCKOUT if failures + 1 >= MAX_FAILED_LOGINS else None
    repository.record_failed_login(connection, user.user_id, locked_until)
