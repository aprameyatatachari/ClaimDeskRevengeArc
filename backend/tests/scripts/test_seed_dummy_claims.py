"""The dummy-claim seeder: payload planning, and a full run against the real API."""

from __future__ import annotations

import random
from dataclasses import replace
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from app.features.claims.schemas import CustomerClaimIn
from app.features.photos.validation import detect_media_type
from app.shared.clock import now_ist
from scripts.seed_dummy_claims.accounts import make_account, solid_png, split_claims
from scripts.seed_dummy_claims.api import ClaimDeskApi
from scripts.seed_dummy_claims.estimates import exact_estimate, gross_of, pick_amount
from scripts.seed_dummy_claims.kit import Kit, KitPolicy, load_kit
from scripts.seed_dummy_claims.runner import SeedOptions, plan_dry_run, seed
from scripts.seed_dummy_claims.scenarios import (
    BUILDERS,
    PlanContext,
    Scenario,
    ScenarioBalancer,
)
from tests.conftest import DEMO_PASSWORD, OPS_EMAIL

TODAY = date(2026, 12, 12)


@pytest.fixture(scope="module")
def kit() -> Kit:
    return load_kit()


def policy_by_number(kit: Kit, policy_no: str) -> KitPolicy:
    return next(policy for policy in kit.policies if policy.policy_no == policy_no)


def options(**overrides: object) -> SeedOptions:
    defaults = SeedOptions(account_count=8, claim_count=24, seed=7, today=TODAY, run_tag="t")
    return replace(defaults, **overrides)


def test_loads_every_kit_policy_and_garage(kit: Kit) -> None:
    assert len(kit.policies) == 29
    assert len(kit.garages) == 28
    assert "MP-1006" in kit.demo_policy_numbers


def test_ncb_at_stake_rounds_like_the_engine(kit: Kit) -> None:
    assert policy_by_number(kit, "MP-1006").ncb_at_stake_inr == 4_000
    assert policy_by_number(kit, "MP-1003").ncb_at_stake_inr == 0


@pytest.mark.parametrize(
    ("total", "accounts", "expected"),
    [(24, 8, [3] * 8), (10, 4, [3, 3, 2, 2]), (2, 3, [1, 1, 0]), (5, 0, [])],
)
def test_split_claims_spreads_evenly(total: int, accounts: int, expected: list[int]) -> None:
    assert split_claims(total, accounts) == expected


def test_pick_amount_stays_in_range_on_fifty_rupee_steps() -> None:
    rng = random.Random(1)
    amounts = [pick_amount(rng, 2_010, 2_400) for _ in range(50)]
    assert all(a is not None and 2_010 <= a <= 2_400 and a % 50 == 0 for a in amounts)
    assert pick_amount(rng, 2_010, 2_040) is None


def test_exact_estimate_pays_exactly_the_target() -> None:
    estimate = exact_estimate(random.Random(3), "glass", 12_350)
    assert gross_of(estimate) == 13_350
    assert {line["part_type"] for line in estimate} == {"glass", "labour"}


def test_generated_photo_passes_the_backend_image_check() -> None:
    assert detect_media_type(solid_png(10, 20, 30), "a.png", 1024 * 1024) == "image/png"


def test_accounts_use_a_reserved_domain_and_unpredictable_passwords(kit: Kit) -> None:
    policy = kit.policies[0]
    first = make_account(random.Random(1), policy, "tag", 1)
    second = make_account(random.Random(1), policy, "tag", 1)
    assert first.email.endswith("@dummy.claimdesk.test")
    assert first.email == second.email
    assert first.password != second.password
    assert len(first.password) >= 10


def test_dry_run_is_reproducible_and_skips_demo_policies(kit: Kit) -> None:
    first, second = plan_dry_run(kit, options()), plan_dry_run(kit, options())
    assert [c.planned.payload for c in first.claims] == [c.planned.payload for c in second.claims]
    assert len(first.accounts) == 8
    assert len(first.claims) == 24
    assert not {a.policy.policy_no for a in first.accounts} & kit.demo_policy_numbers


def test_dry_run_exercises_every_rule(kit: Kit) -> None:
    report = plan_dry_run(kit, options(account_count=12, claim_count=36))
    rules = {result.planned.expected_rule for result in report.claims}
    assert rules == {"R1", "R2", "R3", "R3b", "R4", "R5", "R6", "R7", "R8"}


def test_every_planned_payload_passes_the_api_schema(kit: Kit) -> None:
    report = plan_dry_run(kit, options(account_count=20, claim_count=60))
    for result in report.claims:
        CustomerClaimIn.model_validate(result.planned.payload)


def test_expired_policy_only_gets_claims_that_need_no_live_cover(kit: Kit) -> None:
    expired = policy_by_number(kit, "MP-1005")
    ctx = PlanContext(expired, kit.garages, TODAY)
    assert BUILDERS[Scenario.FAST_TRACK](random.Random(1), ctx) is None
    planned = BUILDERS[Scenario.POLICY_INACTIVE](random.Random(1), ctx)
    assert planned is not None
    assert not expired.start_date <= planned.incident_date <= expired.end_date
    assert planned.incident_date <= TODAY


def test_no_fast_track_when_the_ncb_outweighs_the_limit(kit: Kit) -> None:
    porsche = policy_by_number(kit, "MP-1022")
    ctx = PlanContext(porsche, kit.garages, TODAY)
    assert BUILDERS[Scenario.FAST_TRACK](random.Random(1), ctx) is None


def test_duplicate_needs_a_claim_filed_in_this_run(kit: Kit) -> None:
    policy = policy_by_number(kit, "MP-1001")
    lonely = PlanContext(policy, kit.garages, TODAY)
    assert BUILDERS[Scenario.DUPLICATE](random.Random(1), lonely) is None
    earlier = TODAY - timedelta(days=2)
    paired = replace(lonely, claim_dates=(earlier,), seeded_dates=(earlier,))
    planned = BUILDERS[Scenario.DUPLICATE](random.Random(1), paired)
    assert planned is not None
    assert abs((planned.incident_date - earlier).days) <= 1


def test_balancer_prefers_the_least_used_scenario(kit: Kit) -> None:
    balancer = ScenarioBalancer(random.Random(5))
    ctx = PlanContext(policy_by_number(kit, "MP-1001"), kit.garages, TODAY)
    picked = {balancer.plan(ctx).scenario for _ in range(5)}
    assert len(picked) == 5


def test_seeding_files_claims_the_engine_routes_as_planned(client: TestClient, kit: Kit) -> None:
    api = ClaimDeskApi(client)
    run = options(account_count=12, claim_count=36, today=now_ist().date())

    report = seed(api, kit, run)

    assert not report.errors
    assert len(report.accounts) == 12
    assert [result.error for result in report.claims] == [None] * 36
    decisions = api.ops_decisions(OPS_EMAIL, DEMO_PASSWORD)
    for result in report.claims:
        assert result.filed is not None
        row = decisions[result.filed.claim_id]
        planned = result.planned
        assert (row.matched_rule, row.status) == (planned.expected_rule, planned.expected_status), (
            planned.scenario,
            row.reason,
        )


def test_seeding_stops_creating_accounts_when_policies_run_out(
    client: TestClient, kit: Kit
) -> None:
    api = ClaimDeskApi(client)
    report = seed(api, kit, options(account_count=40, claim_count=40, today=now_ist().date()))
    assert len(report.accounts) == 24
    assert sorted(report.skipped_policies) == sorted(kit.demo_policy_numbers)
    assert report.errors
