"""Plan and file a batch of dummy accounts and claims."""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from datetime import date

from scripts.seed_dummy_claims.accounts import (
    AccountSpec,
    damage_photo,
    make_account,
    split_claims,
)
from scripts.seed_dummy_claims.api import ApiError, ClaimDeskApi, FiledClaim, PolicyTakenError
from scripts.seed_dummy_claims.kit import Kit, KitGarage, KitPolicy
from scripts.seed_dummy_claims.scenarios import PlanContext, PlannedClaim, ScenarioBalancer


@dataclass(frozen=True)
class SeedOptions:
    account_count: int
    claim_count: int
    seed: int
    today: date
    run_tag: str


@dataclass(frozen=True)
class ClaimResult:
    account: AccountSpec
    planned: PlannedClaim
    filed: FiledClaim | None = None
    error: str | None = None


@dataclass
class SeedReport:
    accounts: list[AccountSpec] = field(default_factory=list)
    claims: list[ClaimResult] = field(default_factory=list)
    skipped_policies: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


def plan_account_claims(
    balancer: ScenarioBalancer,
    policy: KitPolicy,
    garages: tuple[KitGarage, ...],
    today: date,
    *,
    existing_dates: tuple[date, ...],
    count: int,
) -> list[PlannedClaim]:
    """Plan ``count`` claims for one policy, each aware of the ones planned before it."""
    planned: list[PlannedClaim] = []
    for _ in range(count):
        seeded = tuple(claim.incident_date for claim in planned)
        ctx = PlanContext(policy, garages, today, existing_dates + seeded, seeded)
        planned.append(balancer.plan(ctx))
    return planned


def candidate_policies(kit: Kit, rng: random.Random) -> list[KitPolicy]:
    """Every policy in random order, the ones demo accounts hold last (likely taken)."""
    shuffled = rng.sample(kit.policies, len(kit.policies))
    return sorted(shuffled, key=lambda policy: policy.policy_no in kit.demo_policy_numbers)


def plan_dry_run(kit: Kit, options: SeedOptions) -> SeedReport:
    """What a real run would try, assuming every non-demo policy is free and claim-free."""
    rng = random.Random(options.seed)
    balancer = ScenarioBalancer(rng)
    report = SeedReport()
    free = [p for p in candidate_policies(kit, rng) if p.policy_no not in kit.demo_policy_numbers]
    chosen = free[: options.account_count]
    for index, (policy, count) in enumerate(
        zip(chosen, split_claims(options.claim_count, len(chosen)), strict=True), start=1
    ):
        account = make_account(rng, policy, options.run_tag, index)
        report.accounts.append(account)
        for planned in plan_account_claims(
            balancer, policy, kit.garages, options.today, existing_dates=(), count=count
        ):
            report.claims.append(ClaimResult(account, planned))
    return report


def _register_next(
    api: ClaimDeskApi,
    rng: random.Random,
    policies: list[KitPolicy],
    options: SeedOptions,
    report: SeedReport,
) -> AccountSpec | None:
    """Register an account on the next free policy, or None when none is left."""
    while policies:
        policy = policies.pop(0)
        account = make_account(rng, policy, options.run_tag, len(report.accounts) + 1)
        try:
            api.register(account)
        except PolicyTakenError:
            report.skipped_policies.append(policy.policy_no)
            continue
        report.accounts.append(account)
        return account
    return None


def _file_all(
    api: ClaimDeskApi, rng: random.Random, account: AccountSpec, planned: list[PlannedClaim]
) -> list[ClaimResult]:
    results: list[ClaimResult] = []
    for number, claim in enumerate(planned, start=1):
        photo_name = f"{claim.scenario.value}-{number}.png"
        try:
            filed = api.file_claim(claim.payload, damage_photo(rng), photo_name)
        except ApiError as error:
            results.append(ClaimResult(account, claim, error=str(error)))
            continue
        results.append(ClaimResult(account, claim, filed=filed))
    return results


def seed(api: ClaimDeskApi, kit: Kit, options: SeedOptions) -> SeedReport:
    """Register accounts on free policies and file the planned claims from each.

    A refused claim is recorded in the report and the run goes on. A refused
    registration (other than a taken policy) stops the run, since every later one
    would likely fail the same way.

    Raises:
        ApiError: registration failed for a reason other than a taken policy.
    """
    rng = random.Random(options.seed)
    balancer = ScenarioBalancer(rng)
    report = SeedReport()
    policies = candidate_policies(kit, rng)
    per_account = split_claims(options.claim_count, options.account_count)
    for count in per_account:
        account = _register_next(api, rng, policies, options, report)
        if account is None:
            report.errors.append(
                f"Only {len(report.accounts)} of {options.account_count} accounts were created: "
                "no free policy is left. Reset the demo data to free them."
            )
            break
        planned = plan_account_claims(
            balancer,
            account.policy,
            kit.garages,
            options.today,
            existing_dates=api.claim_dates(),
            count=count,
        )
        report.claims.extend(_file_all(api, rng, account, planned))
    return report
