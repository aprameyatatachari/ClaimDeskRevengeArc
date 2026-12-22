"""How much of a policy is left this year: cover, no-claim bonus, zero-dep claims and renewal."""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date

from app.features.claims.repository import ClaimRecord
from app.features.engine import (
    APPROVED_STATUSES,
    ZERO_DEP_CLAIM_LIMIT,
    Policy,
    ncb_at_stake_inr,
)


@dataclass(frozen=True)
class PolicyHealth:
    """One policy's standing today. Amounts are whole rupees."""

    idv_inr: int
    idv_used_inr: int
    idv_left_inr: int
    approved_claims_this_year: int
    ncb_percent: int
    ncb_value_inr: int
    zero_dep_addon: bool
    zero_dep_claims_left: int
    zero_dep_claim_limit: int
    start_date: date
    end_date: date
    days_to_renewal: int
    is_active: bool


def _approved_this_year(policy: Policy, claims: Iterable[ClaimRecord]) -> list[ClaimRecord]:
    return [
        claim
        for claim in claims
        if claim.status in APPROVED_STATUSES
        and policy.start_date <= claim.incident_date <= policy.end_date
    ]


def policy_health(policy: Policy, claims: Iterable[ClaimRecord], today: date) -> PolicyHealth:
    """Work out the policy's standing from its claims (M-5 zero-dep limit, M-9 NCB value).

    Cover used counts the approved amount of each approved claim in the policy year, or its
    estimate while no amount has been entered yet.
    """
    approved = _approved_this_year(policy, claims)
    used = sum(claim.approved_amount_inr or claim.estimated_payable_inr for claim in approved)
    zero_dep_left = max(0, ZERO_DEP_CLAIM_LIMIT - len(approved)) if policy.zero_dep_addon else 0
    return PolicyHealth(
        idv_inr=policy.idv_inr,
        idv_used_inr=min(used, policy.idv_inr),
        idv_left_inr=max(0, policy.idv_inr - used),
        approved_claims_this_year=len(approved),
        ncb_percent=policy.ncb_percent,
        ncb_value_inr=ncb_at_stake_inr(policy),
        zero_dep_addon=policy.zero_dep_addon,
        zero_dep_claims_left=zero_dep_left,
        zero_dep_claim_limit=ZERO_DEP_CLAIM_LIMIT,
        start_date=policy.start_date,
        end_date=policy.end_date,
        days_to_renewal=max(0, (policy.end_date - today).days),
        is_active=policy.start_date <= today <= policy.end_date,
    )
