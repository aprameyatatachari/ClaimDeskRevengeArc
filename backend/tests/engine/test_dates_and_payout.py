from datetime import date

import pytest

from app.features.engine import (
    ClaimType,
    EstimateLine,
    compute_payout,
    format_inr,
    ncb_at_stake_inr,
)
from app.features.engine.dates import full_months_between
from app.features.engine.payout import metal_depreciation_percent, round_inr
from tests.engine.factories import make_claim, make_policy, make_prior


class TestFullMonthsBetween:
    def test_month_completes_on_the_same_day(self) -> None:
        assert full_months_between(date(2026, 3, 15), date(2026, 4, 15)) == 1

    def test_month_is_not_complete_the_day_before(self) -> None:
        assert full_months_between(date(2026, 3, 15), date(2026, 4, 14)) == 0

    def test_missing_day_completes_on_month_end(self) -> None:
        assert full_months_between(date(2026, 1, 31), date(2026, 2, 28)) == 1

    def test_leap_february(self) -> None:
        assert full_months_between(date(2027, 1, 30), date(2028, 2, 29)) == 13

    def test_same_date_is_zero(self) -> None:
        assert full_months_between(date(2026, 5, 20), date(2026, 5, 20)) == 0

    def test_end_before_start_raises(self) -> None:
        with pytest.raises(ValueError):
            full_months_between(date(2026, 5, 20), date(2026, 5, 19))


@pytest.mark.parametrize(
    ("months", "percent"),
    [
        (0, 0),
        (6, 0),
        (7, 5),
        (12, 5),
        (13, 10),
        (24, 10),
        (25, 15),
        (36, 15),
        (37, 25),
        (48, 25),
        (49, 35),
        (60, 35),
        (61, 40),
        (200, 40),
    ],
)
def test_metal_depreciation_band_boundaries(months: int, percent: int) -> None:
    assert metal_depreciation_percent(months) == percent


class TestRounding:
    def test_half_rounds_up(self) -> None:
        from decimal import Decimal

        assert round_inr(Decimal("2.5")) == 3
        assert round_inr(Decimal("3.5")) == 4

    def test_ncb_at_stake_rounds_half_up(self) -> None:
        assert ncb_at_stake_inr(make_policy(ncb_percent=45, base_od_premium_inr=8_500)) == 3_825
        assert ncb_at_stake_inr(make_policy(ncb_percent=25, base_od_premium_inr=1_002)) == 251


class TestComputePayout:
    def test_practice_pc1_lines_and_deductible(self) -> None:
        payout = compute_payout(make_claim(), make_policy(), [])
        assert payout.after_depreciation_inr == 7_750
        assert payout.payout_inr == 6_750
        assert [line.depreciation_percent for line in payout.lines] == [50, 25, 0]

    def test_rounds_once_at_the_end_not_per_line(self) -> None:
        claim = make_claim(
            estimate=(
                EstimateLine("Clip", "plastic", 1_001),
                EstimateLine("Clip", "plastic", 1_001),
            )
        )
        # 500.5 + 500.5 = 1001, minus 1000 = 1. Per-line rounding would give 3.
        assert compute_payout(claim, make_policy(), []).payout_inr == 1

    def test_never_negative(self) -> None:
        claim = make_claim(estimate=(EstimateLine("Clip", "plastic", 500),))
        assert compute_payout(claim, make_policy(), []).payout_inr == 0

    def test_empty_estimate_pays_nothing(self) -> None:
        assert compute_payout(make_claim(estimate=()), make_policy(), []).payout_inr == 0

    def test_capped_at_idv(self) -> None:
        claim = make_claim(estimate=(EstimateLine("Body", "glass", 500_000),))
        payout = compute_payout(claim, make_policy(idv_inr=300_000), [])
        assert payout.payout_inr == 300_000
        assert payout.capped_at_idv

    def test_theft_pays_idv_minus_deductible(self) -> None:
        claim = make_claim(
            claim_type=ClaimType.THEFT, estimate=(EstimateLine("Vehicle", "total", 1),)
        )
        payout = compute_payout(claim, make_policy(idv_inr=400_000), [])
        assert payout.method == "theft"
        assert payout.payout_inr == 399_000

    def test_metal_uses_car_age_on_incident_date(self) -> None:
        claim = make_claim(estimate=(EstimateLine("Door", "metal", 10_000),))
        policy = make_policy(first_registration_date=date(2025, 10, 1))
        payout = compute_payout(claim, policy, [])  # 14 months old: 10%
        assert payout.car_age_months == 14
        assert payout.payout_inr == 8_000


class TestZeroDep:
    def test_applies_with_one_prior_approved_claim(self) -> None:
        policy = make_policy(zero_dep_addon=True)
        payout = compute_payout(make_claim(), policy, [make_prior()])
        assert payout.zero_dep_applied
        assert payout.payout_inr == 11_000

    def test_exhausted_after_two_approved_claims_in_the_policy_year(self) -> None:
        policy = make_policy(zero_dep_addon=True)
        priors = [make_prior("P-1"), make_prior("P-2", date(2026, 11, 1))]
        payout = compute_payout(make_claim(), policy, priors)
        assert not payout.zero_dep_applied
        assert payout.payout_inr == 6_750

    def test_ignores_claims_from_a_previous_policy_year(self) -> None:
        policy = make_policy(zero_dep_addon=True)
        priors = [make_prior("P-1", date(2026, 6, 30)), make_prior("P-2", date(2026, 3, 1))]
        assert compute_payout(make_claim(), policy, priors).zero_dep_applied

    def test_ignores_claims_that_were_not_approved(self) -> None:
        from app.features.engine import ClaimStatus

        policy = make_policy(zero_dep_addon=True)
        priors = [
            make_prior("P-1", status=ClaimStatus.REJECTED),
            make_prior("P-2", status=ClaimStatus.MANUAL_REVIEW),
        ]
        assert compute_payout(make_claim(), policy, priors).zero_dep_applied


@pytest.mark.parametrize(
    ("amount", "text"),
    [
        (0, "₹0"),
        (999, "₹999"),
        (6_750, "₹6,750"),
        (125_000, "₹1,25,000"),
        (12_345_678, "₹1,23,45,678"),
    ],
)
def test_format_inr_uses_indian_grouping(amount: int, text: str) -> None:
    assert format_inr(amount) == text
