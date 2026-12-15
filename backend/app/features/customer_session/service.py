"""Customer accounts: register, sign in, and add or switch policies."""

from __future__ import annotations

import sqlite3
from dataclasses import dataclass
from datetime import datetime

from app.features.auth import repository as users
from app.features.auth.passwords import hash_password
from app.features.auth.repository import NewUser, UserRecord
from app.features.auth.roles import Role
from app.features.auth.service import authenticate
from app.features.customer_session import repository
from app.features.customer_session.session import CustomerSession
from app.features.reference.repository import PolicyRecord, find_policy
from app.shared.errors import ConflictError, ForbiddenError, NotFoundError

POLICY_NOT_FOUND = "We couldn't find a policy with that number and registration."
POLICY_TAKEN = (
    "That policy is already on another ClaimDesk account. Sign in to that account, or ask "
    "us to move it."
)


@dataclass(frozen=True)
class Registration:
    full_name: str
    email: str
    password: str
    policy_no: str
    reg_no: str


def _is_customer(role: Role) -> bool:
    return role == Role.CUSTOMER


def _claimable_policy(connection: sqlite3.Connection, policy_no: str, reg_no: str) -> PolicyRecord:
    """A policy whose number and registration match and that no account holds yet."""
    policy = find_policy(connection, policy_no, reg_no)
    if policy is None:
        raise NotFoundError(POLICY_NOT_FOUND)
    if repository.owner_of(connection, policy.terms.policy_no) is not None:
        raise ConflictError(POLICY_TAKEN)
    return policy


def register(
    connection: sqlite3.Connection, registration: Registration, now: datetime
) -> CustomerSession:
    """Create a customer account holding the policy that proves who they are.

    The policy number and registration together are the proof of ownership, as in the
    old sign-in. Call inside a transaction.

    Raises:
        NotFoundError: no policy matches the number and registration.
        ConflictError: the policy or the email already belongs to an account.
    """
    policy = _claimable_policy(connection, registration.policy_no, registration.reg_no)
    if users.find_user_by_email(connection, registration.email):
        raise ConflictError("There is already an account with that email. Sign in instead.")
    user_id = users.insert_user(
        connection,
        NewUser(
            email=registration.email,
            full_name=registration.full_name,
            role=Role.CUSTOMER,
            password_hash=hash_password(registration.password),
        ),
        now,
    )
    repository.link_policy(connection, user_id, policy.terms.policy_no)
    return CustomerSession(user_id=user_id, policy_no=policy.terms.policy_no)


def sign_in(
    connection: sqlite3.Connection, email: str, password: str, now: datetime
) -> CustomerSession:
    """Check the password and open the account on its first policy.

    Raises:
        UnauthorizedError: the credentials don't match an active customer account.
        ForbiddenError: the account holds no policy.
    """
    user = authenticate(connection, email, password, now, allowed=_is_customer)
    policies = repository.policies_of(connection, user.user_id)
    if not policies:
        raise ForbiddenError("There is no policy on this account. Contact us to add one.")
    return CustomerSession(user_id=user.user_id, policy_no=policies[0])


def add_policy(
    connection: sqlite3.Connection, user_id: str, policy_no: str, reg_no: str
) -> CustomerSession:
    """Attach another policy to the account and switch to it. Call inside a transaction.

    Raises:
        NotFoundError: no policy matches.
        ConflictError: the policy belongs to an account already.
    """
    policy = _claimable_policy(connection, policy_no, reg_no)
    repository.link_policy(connection, user_id, policy.terms.policy_no)
    return CustomerSession(user_id=user_id, policy_no=policy.terms.policy_no)


def switch_policy(connection: sqlite3.Connection, user_id: str, policy_no: str) -> CustomerSession:
    """Look at another of the account's own policies.

    Raises:
        NotFoundError: the policy isn't on this account.
    """
    wanted = policy_no.strip().upper()
    if wanted not in repository.policies_of(connection, user_id):
        raise NotFoundError("That policy isn't on your account.")
    return CustomerSession(user_id=user_id, policy_no=wanted)


def load_account(connection: sqlite3.Connection, user_id: str) -> UserRecord:
    user = users.get_user(connection, user_id)
    if user is None:
        raise NotFoundError("Account not found.")
    return user
