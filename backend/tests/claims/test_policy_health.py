"""A policy's standing: cover left, bonus value, zero-dep claims left and renewal."""

from __future__ import annotations

from datetime import date

from app.features.claims.policy_health import policy_health
from app.features.engine import ClaimStatus
from tests.claims.factories import make_record
from tests.engine.factories import make_policy

TODAY = date(2026, 12, 12)


def test_a_policy_with_no_claims_has_all_its_cover() -> None:
    health = policy_health(make_policy(), [], TODAY)

    assert health.idv_used_inr == 0
    assert health.idv_left_inr == 400_000
    assert health.approved_claims_this_year == 0


def test_approved_claims_in_the_policy_year_use_cover() -> None:
    claims = [
        make_record(approved_amount_inr=50_000),
        make_record(claim_id="CL-2", approved_amount_inr=None, estimated_payable_inr=6_000),
    ]

    health = policy_health(make_policy(), claims, TODAY)

    assert health.idv_used_inr == 56_000
    assert health.idv_left_inr == 344_000
    assert health.approved_claims_this_year == 2


def test_open_rejected_and_last_year_claims_do_not_use_cover() -> None:
    claims = [
        make_record(status=ClaimStatus.MANUAL_REVIEW, approved_amount_inr=None),
        make_record(claim_id="CL-2", status=ClaimStatus.REJECTED),
        make_record(claim_id="CL-3", incident_date=date(2026, 6, 30)),
    ]

    assert policy_health(make_policy(), claims, TODAY).idv_used_inr == 0


def test_cover_used_never_goes_past_the_idv() -> None:
    claims = [make_record(approved_amount_inr=450_000)]

    health = policy_health(make_policy(), claims, TODAY)

    assert health.idv_used_inr == 400_000
    assert health.idv_left_inr == 0


def test_zero_dep_claims_left_count_down_to_zero() -> None:
    policy = make_policy(zero_dep_addon=True)
    claims = [make_record(claim_id=f"CL-{n}") for n in range(3)]

    assert policy_health(policy, [], TODAY).zero_dep_claims_left == 2
    assert policy_health(policy, claims[:1], TODAY).zero_dep_claims_left == 1
    assert policy_health(policy, claims, TODAY).zero_dep_claims_left == 0


def test_without_zero_dep_there_are_no_zero_dep_claims() -> None:
    assert policy_health(make_policy(zero_dep_addon=False), [], TODAY).zero_dep_claims_left == 0


def test_bonus_value_is_the_renewal_discount() -> None:
    health = policy_health(make_policy(ncb_percent=25, base_od_premium_inr=8_000), [], TODAY)

    assert health.ncb_value_inr == 2_000


def test_counts_days_to_renewal_and_whether_cover_is_active() -> None:
    health = policy_health(make_policy(), [], TODAY)

    assert health.days_to_renewal == 200
    assert health.is_active


def test_an_ended_policy_is_inactive_with_no_days_left() -> None:
    health = policy_health(make_policy(), [], date(2027, 7, 15))

    assert health.days_to_renewal == 0
    assert not health.is_active
