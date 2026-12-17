"""Plan dummy claims that steer the triage engine to each rule, R1 to R8.

Every scenario builds a customer claim payload from a policy's real terms and says
which rule should route it. A builder returns None when the policy can't produce that
scenario (an expired policy can't be fast-tracked, a scooter can't be high value),
and the balancer then tries the next least-used scenario.
"""

from __future__ import annotations

import random
from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass, replace
from datetime import date, timedelta
from enum import StrEnum
from typing import Any

from scripts.seed_dummy_claims.estimates import (
    CAUSES,
    DESCRIPTIONS,
    exact_estimate,
    mixed_estimate,
    pick_amount,
)
from scripts.seed_dummy_claims.kit import KitGarage, KitPolicy

FAST_TRACK_LIMIT_INR = 25_000
HIGH_VALUE_LIMIT_INR = 100_000
HIGH_VALUE_CEILING_INR = 800_000
# Keep the gross well under the 75% total-loss line unless a total loss is the point.
SAFE_SHARE_OF_IDV = 0.7
MIXED_BUDGET_SHARE_OF_IDV = 0.5
MIXED_BUDGET_CEILING_INR = 60_000
FRESH_DAYS = 6
EARLY_CLAIM_DAYS = 15
LATE_DAYS = range(9, 31)
DUPLICATE_WINDOW_DAYS = 3
INACTIVE_LOOKBACK_DAYS = 60
REQUIRED_DOCUMENTS: dict[str, tuple[str, ...]] = {
    "accident": ("RC", "DRIVING_LICENCE", "REPAIR_ESTIMATE"),
    "theft": ("RC", "DRIVING_LICENCE", "FIR", "BOTH_KEYS"),
    "flood": ("RC", "REPAIR_ESTIMATE"),
    "glass": ("RC", "REPAIR_ESTIMATE"),
}
"""Documents ticked in the form. PHOTOS comes from the photo upload, never the form."""
REPAIR_TYPES = ("accident", "flood", "glass")
EXCLUSIONS: tuple[dict[str, Any], ...] = (
    {"driver_had_valid_licence": False},
    {"alcohol_involved": True},
    {"commercial_use": True},
    {"cause": "mechanical_breakdown"},
    {"cause": "wear_and_tear"},
)


class Scenario(StrEnum):
    POLICY_INACTIVE = "policy_inactive"
    EXCLUSION = "exclusion"
    DOCS_PENDING = "docs_pending"
    GARAGE_QUOTE = "garage_quote"
    THEFT = "theft"
    BIG_REPAIR = "big_repair"
    LATE_INTIMATION = "late_intimation"
    EARLY_CLAIM = "early_claim"
    DUPLICATE = "duplicate"
    NCB_ADVISORY = "ncb_advisory"
    FAST_TRACK = "fast_track"
    STANDARD_REVIEW = "standard_review"


EXPECTED_ROUTING: dict[Scenario, tuple[str, str]] = {
    Scenario.POLICY_INACTIVE: ("R1", "REJECT_RECOMMENDED"),
    Scenario.EXCLUSION: ("R2", "REJECT_RECOMMENDED"),
    Scenario.DOCS_PENDING: ("R3", "DOCS_PENDING"),
    Scenario.GARAGE_QUOTE: ("R3b", "AWAITING_GARAGE_QUOTE"),
    Scenario.THEFT: ("R4", "SENIOR_REVIEW"),
    Scenario.BIG_REPAIR: ("R4", "SENIOR_REVIEW"),
    Scenario.LATE_INTIMATION: ("R5", "MANUAL_REVIEW"),
    Scenario.EARLY_CLAIM: ("R5", "MANUAL_REVIEW"),
    Scenario.DUPLICATE: ("R5", "MANUAL_REVIEW"),
    Scenario.NCB_ADVISORY: ("R6", "CUSTOMER_CONFIRMATION_PENDING"),
    Scenario.FAST_TRACK: ("R7", "FAST_TRACK_APPROVED"),
    Scenario.STANDARD_REVIEW: ("R8", "MANUAL_REVIEW"),
}


@dataclass(frozen=True)
class PlanContext:
    """What a builder may look at: the policy, the garages, today and earlier claims."""

    policy: KitPolicy
    garages: tuple[KitGarage, ...]
    today: date
    claim_dates: tuple[date, ...] = ()
    """Incident dates of every claim already on the policy."""
    seeded_dates: tuple[date, ...] = ()
    """Incident dates of the claims this run filed on the policy. All are still open."""


@dataclass(frozen=True)
class PlannedClaim:
    scenario: Scenario
    expected_rule: str
    expected_status: str
    payload: dict[str, Any]

    @property
    def incident_date(self) -> date:
        return date.fromisoformat(self.payload["incident_date"])


Builder = Callable[[random.Random, PlanContext], PlannedClaim | None]


def _days(first: date, last: date) -> list[date]:
    return [first + timedelta(days=offset) for offset in range((last - first).days + 1)]


def _in_force(ctx: PlanContext, day: date) -> bool:
    policy = ctx.policy
    return policy.start_date <= day <= min(policy.end_date, ctx.today)


def _recent_dates(ctx: PlanContext) -> list[date]:
    """Recent incident dates inside the policy period; flags don't matter for R1 to R4."""
    first = max(ctx.today - timedelta(days=FRESH_DAYS), ctx.policy.first_registration_date)
    return [day for day in _days(first, ctx.today) if _in_force(ctx, day)]


def _clean_dates(ctx: PlanContext) -> list[date]:
    """Recent dates that raise no early-claim, late or duplicate flag (needed past R5)."""
    earliest = ctx.policy.start_date + timedelta(days=EARLY_CLAIM_DAYS)
    return [
        day
        for day in _recent_dates(ctx)
        if day >= earliest
        and all(abs((day - other).days) > DUPLICATE_WINDOW_DAYS for other in ctx.claim_dates)
    ]


def _garage(rng: random.Random, ctx: PlanContext, *, network: bool) -> KitGarage | None:
    matching = [garage for garage in ctx.garages if garage.network is network]
    local = [garage for garage in matching if garage.city == ctx.policy.city]
    pool = local or matching
    return rng.choice(pool) if pool else None


def _payload(
    rng: random.Random,
    ctx: PlanContext,
    *,
    claim_type: str,
    incident_date: date,
    garage: KitGarage | None,
    estimate: list[dict[str, Any]],
) -> dict[str, Any]:
    return {
        "claim_type": claim_type,
        "incident_date": incident_date.isoformat(),
        "garage_id": garage.garage_id if garage else None,
        "description": rng.choice(DESCRIPTIONS[claim_type]),
        "declarations": {
            "driver_had_valid_licence": True,
            "alcohol_involved": False,
            "commercial_use": False,
            "cause": CAUSES[claim_type],
        },
        "documents_submitted": list(REQUIRED_DOCUMENTS[claim_type]),
        "estimate": estimate,
    }


def _planned(scenario: Scenario, payload: dict[str, Any]) -> PlannedClaim:
    rule, status = EXPECTED_ROUTING[scenario]
    return PlannedClaim(scenario, rule, status, payload)


def _mixed_budget(policy: KitPolicy) -> int:
    return min(MIXED_BUDGET_CEILING_INR, int(policy.idv_inr * MIXED_BUDGET_SHARE_OF_IDV))


def _max_exact_payout(policy: KitPolicy) -> int:
    return int(policy.idv_inr * SAFE_SHARE_OF_IDV) - 1_000


def _ordinary_repair(
    rng: random.Random, ctx: PlanContext, scenario: Scenario, dates: list[date]
) -> PlannedClaim | None:
    """A complete, moderate claim at a network garage on one of ``dates``."""
    garage = _garage(rng, ctx, network=True)
    if not dates or garage is None:
        return None
    claim_type = rng.choice(REPAIR_TYPES)
    estimate = mixed_estimate(rng, claim_type, _mixed_budget(ctx.policy))
    payload = _payload(
        rng,
        ctx,
        claim_type=claim_type,
        incident_date=rng.choice(dates),
        garage=garage,
        estimate=estimate,
    )
    return _planned(scenario, payload)


def _policy_inactive(rng: random.Random, ctx: PlanContext) -> PlannedClaim | None:
    """An incident before the policy started or after it ended (R1)."""
    policy = ctx.policy
    lookback = policy.start_date - timedelta(days=INACTIVE_LOOKBACK_DAYS)
    before_start = _days(
        max(policy.first_registration_date, lookback),
        min(policy.start_date - timedelta(days=1), ctx.today),
    )
    after_end = _days(policy.end_date + timedelta(days=1), ctx.today)
    dates = after_end + before_start
    garage = _garage(rng, ctx, network=rng.random() < 0.5)
    if not dates or garage is None:
        return None
    claim_type = rng.choice(REPAIR_TYPES)
    payload = _payload(
        rng,
        ctx,
        claim_type=claim_type,
        incident_date=rng.choice(dates),
        garage=garage,
        estimate=mixed_estimate(rng, claim_type, _mixed_budget(policy)),
    )
    return _planned(Scenario.POLICY_INACTIVE, payload)


def _exclusion(rng: random.Random, ctx: PlanContext) -> PlannedClaim | None:
    claim = _ordinary_repair(rng, ctx, Scenario.EXCLUSION, _recent_dates(ctx))
    if claim is None:
        return None
    declarations = claim.payload["declarations"] | rng.choice(EXCLUSIONS)
    return replace(claim, payload=claim.payload | {"declarations": declarations})


def _docs_pending(rng: random.Random, ctx: PlanContext) -> PlannedClaim | None:
    claim = _ordinary_repair(rng, ctx, Scenario.DOCS_PENDING, _recent_dates(ctx))
    if claim is None:
        return None
    documents: list[str] = claim.payload["documents_submitted"]
    missing = set(rng.sample(documents, rng.randint(1, len(documents))))
    kept = [document for document in documents if document not in missing]
    return replace(claim, payload=claim.payload | {"documents_submitted": kept})


def _garage_quote(rng: random.Random, ctx: PlanContext) -> PlannedClaim | None:
    claim = _ordinary_repair(rng, ctx, Scenario.GARAGE_QUOTE, _recent_dates(ctx))
    if claim is None:
        return None
    documents = [doc for doc in claim.payload["documents_submitted"] if doc != "REPAIR_ESTIMATE"]
    return replace(
        claim, payload=claim.payload | {"documents_submitted": documents, "estimate": []}
    )


def _theft(rng: random.Random, ctx: PlanContext) -> PlannedClaim | None:
    dates = _recent_dates(ctx)
    if not dates:
        return None
    payload = _payload(
        rng, ctx, claim_type="theft", incident_date=rng.choice(dates), garage=None, estimate=[]
    )
    return _planned(Scenario.THEFT, payload)


def _big_repair(rng: random.Random, ctx: PlanContext) -> PlannedClaim | None:
    """High value (payout over ₹1 lakh) where the IDV allows it, else a total loss."""
    policy = ctx.policy
    dates, garage = _recent_dates(ctx), _garage(rng, ctx, network=True)
    if not dates or garage is None:
        return None
    claim_type = rng.choice(("accident", "flood"))
    payout = pick_amount(
        rng,
        HIGH_VALUE_LIMIT_INR + 10_000,
        min(HIGH_VALUE_CEILING_INR, _max_exact_payout(policy)),
    )
    if payout is None:
        total_loss = pick_amount(rng, int(policy.idv_inr * 0.8), policy.idv_inr)
        payout = (total_loss or policy.idv_inr) - 1_000
    estimate = exact_estimate(rng, claim_type, payout)
    payload = _payload(
        rng,
        ctx,
        claim_type=claim_type,
        incident_date=rng.choice(dates),
        garage=garage,
        estimate=estimate,
    )
    return _planned(Scenario.BIG_REPAIR, payload)


def _late_intimation(rng: random.Random, ctx: PlanContext) -> PlannedClaim | None:
    dates = [ctx.today - timedelta(days=days) for days in LATE_DAYS]
    in_force = [day for day in dates if _in_force(ctx, day)]
    return _ordinary_repair(rng, ctx, Scenario.LATE_INTIMATION, in_force)


def _early_claim(rng: random.Random, ctx: PlanContext) -> PlannedClaim | None:
    last_early = ctx.policy.start_date + timedelta(days=EARLY_CLAIM_DAYS - 1)
    dates = [day for day in _recent_dates(ctx) if day <= last_early]
    return _ordinary_repair(rng, ctx, Scenario.EARLY_CLAIM, dates)


def _duplicate(rng: random.Random, ctx: PlanContext) -> PlannedClaim | None:
    near = {other + timedelta(days=shift) for other in ctx.seeded_dates for shift in (-1, 0, 1)}
    dates = sorted(day for day in near if _in_force(ctx, day))
    return _ordinary_repair(rng, ctx, Scenario.DUPLICATE, dates)


def _exact_claim(
    rng: random.Random,
    ctx: PlanContext,
    scenario: Scenario,
    payout_range: tuple[int, int],
    garage: KitGarage | None,
) -> PlannedClaim | None:
    """A complete claim on a clean date whose payout lands in ``payout_range``."""
    dates = _clean_dates(ctx)
    payout = pick_amount(rng, *payout_range)
    if not dates or payout is None or garage is None:
        return None
    claim_type = rng.choice(REPAIR_TYPES)
    payload = _payload(
        rng,
        ctx,
        claim_type=claim_type,
        incident_date=rng.choice(dates),
        garage=garage,
        estimate=exact_estimate(rng, claim_type, payout),
    )
    return _planned(scenario, payload)


def _ncb_advisory(rng: random.Random, ctx: PlanContext) -> PlannedClaim | None:
    stake = ctx.policy.ncb_at_stake_inr
    high = min(stake - 1, _max_exact_payout(ctx.policy))
    garage = _garage(rng, ctx, network=True)
    return _exact_claim(rng, ctx, Scenario.NCB_ADVISORY, (1, high), garage)


def _fast_track(rng: random.Random, ctx: PlanContext) -> PlannedClaim | None:
    low = max(ctx.policy.ncb_at_stake_inr, 2_000)
    high = min(FAST_TRACK_LIMIT_INR, _max_exact_payout(ctx.policy))
    garage = _garage(rng, ctx, network=True)
    return _exact_claim(rng, ctx, Scenario.FAST_TRACK, (low, high), garage)


def _standard_review(rng: random.Random, ctx: PlanContext) -> PlannedClaim | None:
    """Payout the NCB is worth, but not fast-trackable: a reviewer checks it (R8)."""
    high = min(HIGH_VALUE_LIMIT_INR, _max_exact_payout(ctx.policy))
    stake = ctx.policy.ncb_at_stake_inr
    if rng.random() < 0.5:
        garage = _garage(rng, ctx, network=False)
        low = max(stake, 2_000)
    else:
        garage = _garage(rng, ctx, network=True)
        low = max(stake, FAST_TRACK_LIMIT_INR + 1)
    return _exact_claim(rng, ctx, Scenario.STANDARD_REVIEW, (low, high), garage)


BUILDERS: dict[Scenario, Builder] = {
    Scenario.POLICY_INACTIVE: _policy_inactive,
    Scenario.EXCLUSION: _exclusion,
    Scenario.DOCS_PENDING: _docs_pending,
    Scenario.GARAGE_QUOTE: _garage_quote,
    Scenario.THEFT: _theft,
    Scenario.BIG_REPAIR: _big_repair,
    Scenario.LATE_INTIMATION: _late_intimation,
    Scenario.EARLY_CLAIM: _early_claim,
    Scenario.DUPLICATE: _duplicate,
    Scenario.NCB_ADVISORY: _ncb_advisory,
    Scenario.FAST_TRACK: _fast_track,
    Scenario.STANDARD_REVIEW: _standard_review,
}


class NoScenarioFitsError(ValueError):
    """The policy can't produce any scenario (for example, it starts in the future)."""


class ScenarioBalancer:
    """Spreads claims across scenarios: each claim gets the least-used scenario that fits."""

    def __init__(self, rng: random.Random) -> None:
        self._rng = rng
        self._counts: Counter[Scenario] = Counter()

    @property
    def counts(self) -> dict[Scenario, int]:
        return dict(self._counts)

    def plan(self, ctx: PlanContext) -> PlannedClaim:
        """Plan the next claim for ``ctx.policy``.

        Raises:
            NoScenarioFitsError: no scenario can be built for this policy today.
        """
        order = sorted(Scenario, key=lambda scenario: (self._counts[scenario], self._rng.random()))
        for scenario in order:
            planned = BUILDERS[scenario](self._rng, ctx)
            if planned is not None:
                self._counts[scenario] += 1
                return planned
        raise NoScenarioFitsError(f"No dummy claim fits policy {ctx.policy.policy_no} today.")
