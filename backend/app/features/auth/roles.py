"""Who can do what. Staff roles form a ladder: ops < senior ops < admin."""

from __future__ import annotations

from enum import StrEnum


class Role(StrEnum):
    CUSTOMER = "customer"
    OPS = "ops"
    SENIOR_OPS = "senior_ops"
    ADMIN = "admin"


# Each staff role can do everything the roles below it can.
STAFF_RANK: dict[Role, int] = {Role.OPS: 1, Role.SENIOR_OPS: 2, Role.ADMIN: 3}
STAFF_ROLES = frozenset(STAFF_RANK)
# How a role reads in a sentence: "Only senior ops can do this."
ROLE_NAMES: dict[Role, str] = {
    Role.OPS: "ops",
    Role.SENIOR_OPS: "senior ops",
    Role.ADMIN: "an administrator",
}


def is_staff(role: Role) -> bool:
    """True for anyone who signs in to the ops app."""
    return role in STAFF_ROLES


def has_at_least(role: Role, minimum: Role) -> bool:
    """True when ``role`` is a staff role at or above ``minimum`` on the ladder."""
    return is_staff(role) and STAFF_RANK[role] >= STAFF_RANK[minimum]
