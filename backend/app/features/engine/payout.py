"""Payout estimate (Part A: M-2 to M-5, M-9)."""

from __future__ import annotations

from collections.abc import Sequence
from decimal import ROUND_HALF_UP, Decimal

from app.features.engine.dates import full_months_between, is_within
from app.features.engine.models import (
    APPROVED_STATUSES,
    DEDUCTIBLE_INR,
    FLAT_DEPRECIATION_PERCENT,
    METAL,
    METAL_DEPRECIATION_BANDS,
    METAL_OLDEST_PERCENT,
    ZERO_DEP_CLAIM_LIMIT,
    ClaimInput,
    ClaimType,
    PayoutBreakdown,
    PayoutLine,
    Policy,
    PriorClaim,
)

HUNDRED = Decimal(100)


def round_inr(value: Decimal) -> int:
    """Round to the nearest rupee, halves up (Part D2.1)."""
    return int(value.quantize(Decimal(1), rounding=ROUND_HALF_UP))


def metal_depreciation_percent(car_age_months: int) -> int:
    """Metal depreciation for a car of the given age in full months (M-4)."""
    for max_months, percent in METAL_DEPRECIATION_BANDS:
        if car_age_months <= max_months:
            return percent
    return METAL_OLDEST_PERCENT


def depreciation_percent(part_type: str, car_age_months: int) -> int:
    """Depreciation for one part type. Raises KeyError for an unknown part type."""
    if part_type == METAL:
        return metal_depreciation_percent(car_age_months)
    return FLAT_DEPRECIATION_PERCENT[part_type]


def count_approved_claims_in_policy_year(policy: Policy, prior_claims: Sequence[PriorClaim]) -> int:
    """Approved claims whose incident falls in the policy year (M-5, Part D2.5)."""
    return sum(
        1
        for prior in prior_claims
        if prior.status in APPROVED_STATUSES
        and is_within(prior.incident_date, policy.start_date, policy.end_date)
    )


def ncb_at_stake_inr(policy: Policy) -> int:
    """The renewal discount lost if this claim is paid (M-9)."""
    return round_inr(Decimal(policy.ncb_percent) * Decimal(policy.base_od_premium_inr) / HUNDRED)


def compute_payout(
    claim: ClaimInput, policy: Policy, prior_claims: Sequence[PriorClaim]
) -> PayoutBreakdown:
    """Estimate what the policy pays for this claim, with every step shown."""
    car_age = full_months_between(policy.first_registration_date, claim.incident_date)
    approved_this_year = count_approved_claims_in_policy_year(policy, prior_claims)
    zero_dep = policy.zero_dep_addon and approved_this_year < ZERO_DEP_CLAIM_LIMIT
    gross = sum(line.amount_inr for line in claim.estimate)

    if claim.claim_type == ClaimType.THEFT:
        payout = max(0, policy.idv_inr - DEDUCTIBLE_INR)
        return PayoutBreakdown(
            method="theft",
            car_age_months=car_age,
            zero_dep_applied=False,
            approved_claims_this_year=approved_this_year,
            lines=(),
            gross_estimate_inr=gross,
            after_depreciation_inr=float(policy.idv_inr),
            deductible_inr=DEDUCTIBLE_INR,
            idv_inr=policy.idv_inr,
            capped_at_idv=False,
            payout_inr=payout,
        )

    lines: list[PayoutLine] = []
    total_after = Decimal(0)
    for line in claim.estimate:
        percent = 0 if zero_dep else depreciation_percent(line.part_type, car_age)
        after = Decimal(line.amount_inr) * (HUNDRED - percent) / HUNDRED
        total_after += after
        lines.append(
            PayoutLine(
                item=line.item,
                part_type=line.part_type,
                amount_inr=line.amount_inr,
                depreciation_percent=percent,
                after_depreciation_inr=float(after),
            )
        )

    uncapped = total_after - DEDUCTIBLE_INR
    capped = min(max(uncapped, Decimal(0)), Decimal(policy.idv_inr))
    return PayoutBreakdown(
        method="lines",
        car_age_months=car_age,
        zero_dep_applied=zero_dep,
        approved_claims_this_year=approved_this_year,
        lines=tuple(lines),
        gross_estimate_inr=gross,
        after_depreciation_inr=float(total_after),
        deductible_inr=DEDUCTIBLE_INR,
        idv_inr=policy.idv_inr,
        capped_at_idv=uncapped > policy.idv_inr,
        payout_inr=round_inr(capped),
    )
