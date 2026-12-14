"""B2 flags, computed on every claim before triage (Part D3.1)."""

from __future__ import annotations

from collections.abc import Sequence

from app.features.engine.models import (
    DUPLICATE_WINDOW_DAYS,
    EARLY_CLAIM_DAYS,
    HIGH_VALUE_LIMIT_INR,
    LATE_INTIMATION_DAYS,
    NOT_DUPLICATE_STATUSES,
    TOTAL_LOSS_SHARE_OF_IDV,
    ZERO_DEP_CLAIM_LIMIT,
    ClaimInput,
    ClaimType,
    Flag,
    PayoutBreakdown,
    Policy,
    PriorClaim,
)


def is_early_claim(claim: ClaimInput, policy: Policy) -> bool:
    days_after_start = (claim.incident_date - policy.start_date).days
    return 0 <= days_after_start < EARLY_CLAIM_DAYS


def is_late_intimation(claim: ClaimInput) -> bool:
    return (claim.reported_at.date() - claim.incident_date).days > LATE_INTIMATION_DAYS


def find_duplicate(claim: ClaimInput, prior_claims: Sequence[PriorClaim]) -> PriorClaim | None:
    """Return another live claim on the policy within the duplicate window, if any."""
    for prior in prior_claims:
        if prior.claim_id == claim.claim_id or prior.status in NOT_DUPLICATE_STATUSES:
            continue
        if abs((prior.incident_date - claim.incident_date).days) <= DUPLICATE_WINDOW_DAYS:
            return prior
    return None


def is_total_loss_candidate(claim: ClaimInput, policy: Policy, gross_estimate_inr: int) -> bool:
    if claim.claim_type == ClaimType.THEFT:
        return False
    return gross_estimate_inr > TOTAL_LOSS_SHARE_OF_IDV * policy.idv_inr


def compute_flags(
    claim: ClaimInput,
    policy: Policy,
    prior_claims: Sequence[PriorClaim],
    payout: PayoutBreakdown,
) -> list[Flag]:
    """Evaluate every B2 flag. Rule flags (R1, R2, R6) are added by triage."""
    flags: list[Flag] = []
    if is_early_claim(claim, policy):
        flags.append(Flag.EARLY_CLAIM)
    if is_late_intimation(claim):
        flags.append(Flag.LATE_INTIMATION)
    if find_duplicate(claim, prior_claims) is not None:
        flags.append(Flag.DUPLICATE_SUSPECTED)
    if is_total_loss_candidate(claim, policy, payout.gross_estimate_inr):
        flags.append(Flag.TOTAL_LOSS_CANDIDATE)
    if payout.payout_inr > HIGH_VALUE_LIMIT_INR:
        flags.append(Flag.HIGH_VALUE)
    if policy.zero_dep_addon and payout.approved_claims_this_year >= ZERO_DEP_CLAIM_LIMIT:
        flags.append(Flag.ZERO_DEP_EXHAUSTED)
    return flags
