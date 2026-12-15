"""Which ops actions each staff role may take on a claim.

Ops work the queue and escalate. Only senior ops and admins decide money and
rejections: approving, rejecting, settling, and entering a garage's estimate lines.
"""

from __future__ import annotations

from app.features.auth.repository import UserRecord
from app.features.auth.roles import ROLE_NAMES, Role, has_at_least
from app.features.claims.schemas import OpsUpdateIn
from app.features.engine import ClaimStatus
from app.shared.errors import ForbiddenError

DECIDING_ROLE = Role.SENIOR_OPS
SENIOR_ONLY_STATUSES = frozenset({ClaimStatus.APPROVED, ClaimStatus.REJECTED, ClaimStatus.SETTLED})


def actor_label(staff: UserRecord) -> str:
    """How a staff member appears in a claim's audit trail: "Rohan Iyer (senior ops)"."""
    return f"{staff.full_name} ({ROLE_NAMES[staff.role]})"


def can_decide(role: Role) -> bool:
    """True when ``role`` may approve, reject, settle and enter amounts or estimate lines."""
    return has_at_least(role, DECIDING_ROLE)


def transitions_for(role: Role, transitions: list[str]) -> list[str]:
    """The subset of ``transitions`` that ``role`` may make."""
    if can_decide(role):
        return transitions
    return [status for status in transitions if ClaimStatus(status) not in SENIOR_ONLY_STATUSES]


def check_update_authority(role: Role, update: OpsUpdateIn) -> None:
    """Refuse an ops change the role may not make.

    Raises:
        ForbiddenError: the change approves, rejects, settles or sets an amount, and the
            role is below senior ops.
    """
    if can_decide(role):
        return
    if update.status in SENIOR_ONLY_STATUSES or update.approved_amount_inr is not None:
        raise ForbiddenError(
            f"Only {ROLE_NAMES[DECIDING_ROLE]} can approve, reject or settle a claim, or set "
            "an amount. Escalate it to SENIOR_REVIEW with a tag instead."
        )


def check_estimate_authority(role: Role) -> None:
    """Refuse estimate-line entry below senior ops.

    Raises:
        ForbiddenError: the role is below senior ops.
    """
    if not can_decide(role):
        raise ForbiddenError(
            f"Only {ROLE_NAMES[DECIDING_ROLE]} can enter estimate lines. The claim stays in "
            "the garage quote view until they do."
        )
