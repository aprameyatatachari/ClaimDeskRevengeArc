"""Admin changes to policies, garages and customer accounts. Call each inside a transaction."""

from __future__ import annotations

import sqlite3
from datetime import datetime
from typing import Any

from app.features.admin_console.schemas import (
    CustomerIn,
    CustomerUpdateIn,
    GarageIn,
    GarageUpdateIn,
)
from app.features.auth import repository as users
from app.features.auth.passwords import hash_password
from app.features.auth.repository import NewUser, UserRecord
from app.features.auth.roles import Role
from app.features.customer_session import repository as links
from app.features.reference import repository as reference
from app.features.reference.repository import GarageRecord, PolicyFields
from app.shared.clock import now_ist
from app.shared.errors import ConflictError, NotFoundError


def create_policy(connection: sqlite3.Connection, fields: PolicyFields) -> str:
    """Add a policy under the next free number and return that number."""
    policy_no = reference.next_policy_no(connection)
    reference.insert_policy(connection, policy_no, fields)
    return policy_no


def update_policy(connection: sqlite3.Connection, policy_no: str, fields: PolicyFields) -> None:
    """Change a policy's terms. Claims already decided keep the decision they got.

    Raises:
        NotFoundError: unknown policy.
    """
    _require_policy(connection, policy_no)
    reference.update_policy(connection, policy_no, fields)


def delete_policy(connection: sqlite3.Connection, policy_no: str) -> None:
    """Remove a policy that has never had a claim.

    Raises:
        NotFoundError: unknown policy.
        ConflictError: the policy has claims, which must keep their policy.
    """
    _require_policy(connection, policy_no)
    if reference.count_policy_claims(connection, policy_no):
        raise ConflictError(f"{policy_no} has claims, so it can't be deleted.")
    holder = links.owner_of(connection, policy_no)
    if holder and links.policies_of(connection, holder) == [policy_no]:
        raise ConflictError(
            f"{policy_no} is the only policy on a customer account. Delete the account first."
        )
    reference.delete_policy(connection, policy_no)


def _require_policy(connection: sqlite3.Connection, policy_no: str) -> None:
    if reference.get_policy(connection, policy_no) is None:
        raise NotFoundError(f"Policy {policy_no} was not found.")


def create_garage(connection: sqlite3.Connection, body: GarageIn) -> GarageRecord:
    garage = GarageRecord(
        garage_id=reference.next_garage_id(connection),
        name=body.name,
        city=body.city,
        network=body.network,
    )
    reference.save_garage(connection, garage)
    return garage


def update_garage(
    connection: sqlite3.Connection, garage_id: str, body: GarageUpdateIn
) -> GarageRecord:
    """Rename, move, change network status, or bring a removed garage back.

    Raises:
        NotFoundError: unknown garage.
    """
    current = _require_garage(connection, garage_id)
    garage = GarageRecord(
        garage_id=current.garage_id,
        name=body.name,
        city=body.city,
        network=body.network,
        active=body.active,
    )
    reference.save_garage(connection, garage)
    return garage


def remove_garage(connection: sqlite3.Connection, garage_id: str) -> bool:
    """Take a garage off the list for new claims. Returns True when it was deleted outright.

    A garage no claim has used is deleted; one with claims is only switched off, so
    those claims still show where the car was repaired.

    Raises:
        NotFoundError: unknown garage.
    """
    current = _require_garage(connection, garage_id)
    if reference.count_garage_claims(connection, current.garage_id) == 0:
        connection.execute("DELETE FROM garages WHERE garage_id = ?", (current.garage_id,))
        return True
    reference.save_garage(
        connection,
        GarageRecord(current.garage_id, current.name, current.city, current.network, False),
    )
    return False


def _require_garage(connection: sqlite3.Connection, garage_id: str) -> GarageRecord:
    garage = reference.get_garage(connection, garage_id)
    if garage is None:
        raise NotFoundError(f"Garage {garage_id} was not found.")
    return garage


def customer_view(connection: sqlite3.Connection, user: UserRecord) -> dict[str, Any]:
    """An account as the admin sees it. Never the password hash."""
    return {
        "user_id": user.user_id,
        "email": user.email,
        "full_name": user.full_name,
        "is_active": user.is_active,
        "is_locked": user.locked_until is not None and user.locked_until > now_ist(),
        "created_at": user.created_at.isoformat(timespec="seconds"),
        "policy_nos": links.policies_of(connection, user.user_id),
    }


def create_customer(connection: sqlite3.Connection, body: CustomerIn, now: datetime) -> str:
    """Open an account for a customer with the policies named. Returns the user id.

    Raises:
        ConflictError: the email is taken, or a policy is on another account.
        NotFoundError: a policy doesn't exist.
    """
    if users.find_user_by_email(connection, body.email):
        raise ConflictError("There is already an account with that email.")
    policy_nos = [_free_policy(connection, number) for number in dict.fromkeys(body.policy_nos)]
    user_id = users.insert_user(
        connection,
        NewUser(
            email=body.email,
            full_name=body.full_name,
            role=Role.CUSTOMER,
            password_hash=hash_password(body.password),
        ),
        now,
    )
    for policy_no in policy_nos:
        links.link_policy(connection, user_id, policy_no)
    return user_id


def update_customer(connection: sqlite3.Connection, user_id: str, body: CustomerUpdateIn) -> None:
    """Edit name or email, switch the account on or off, or set a new password.

    Raises:
        NotFoundError: unknown customer.
        ConflictError: the new email belongs to another account.
    """
    user = require_customer(connection, user_id)
    email = body.email or user.email
    other = users.find_user_by_email(connection, email)
    if other and other.user_id != user.user_id:
        raise ConflictError("There is already an account with that email.")
    users.update_profile(connection, user_id, body.full_name or user.full_name, email)
    if body.password:
        users.set_password_hash(connection, user_id, hash_password(body.password))
    if body.is_active is not None or body.password:
        # A reset or a switch-on also clears a lockout, so the customer can sign in now.
        users.set_active(
            connection, user_id, user.is_active if body.is_active is None else body.is_active
        )


def link_customer_policy(connection: sqlite3.Connection, user_id: str, policy_no: str) -> None:
    """Put a policy on the account, without the registration check customers go through.

    Raises:
        NotFoundError: unknown customer or policy.
        ConflictError: the policy is on another account.
    """
    require_customer(connection, user_id)
    links.link_policy(connection, user_id, _free_policy(connection, policy_no))


def unlink_customer_policy(connection: sqlite3.Connection, user_id: str, policy_no: str) -> None:
    """Take a policy off the account. The last one can't go: every account holds one.

    Raises:
        NotFoundError: unknown customer, or the policy isn't on the account.
        ConflictError: it is the account's only policy.
    """
    require_customer(connection, user_id)
    wanted = policy_no.strip().upper()
    held = links.policies_of(connection, user_id)
    if wanted not in held:
        raise NotFoundError(f"{wanted} isn't on this account.")
    if held == [wanted]:
        raise ConflictError("This is the account's only policy. Delete the account instead.")
    links.unlink_policy(connection, user_id, wanted)


def delete_customer(connection: sqlite3.Connection, user_id: str) -> None:
    """Delete the account. Its policies and claims stay; they can join another account.

    Raises:
        NotFoundError: unknown customer.
    """
    require_customer(connection, user_id)
    users.delete_user(connection, user_id)


def require_customer(connection: sqlite3.Connection, user_id: str) -> UserRecord:
    user = users.get_user(connection, user_id)
    if user is None or user.role != Role.CUSTOMER:
        raise NotFoundError("Customer account not found.")
    return user


def _free_policy(connection: sqlite3.Connection, policy_no: str) -> str:
    policy = reference.get_policy(connection, policy_no)
    if policy is None:
        raise NotFoundError(f"Policy {policy_no.strip().upper()} was not found.")
    number = policy.terms.policy_no
    if links.owner_of(connection, number) is not None:
        raise ConflictError(f"{number} is already on another account.")
    return number
