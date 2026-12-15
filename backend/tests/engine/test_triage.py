from datetime import date, datetime

import pytest

from app.features.engine import (
    ClaimStatus,
    ClaimType,
    EstimateLine,
    TriageOptions,
    assess_claim,
)
from tests.engine.factories import (
    NETWORK_GARAGE,
    OUTSIDE_GARAGE,
    make_claim,
    make_declarations,
    make_policy,
    make_prior,
)


def test_clean_small_claim_at_network_garage_is_fast_tracked() -> None:
    result = assess_claim(make_claim(), make_policy(), NETWORK_GARAGE, [])
    assert result.status == ClaimStatus.FAST_TRACK_APPROVED
    assert result.matched_rule == "R7"
    assert result.notifications == ("ACK", "APPROVED")
    assert result.reason.startswith("R7: Payout ₹6,750 <= ₹25,000")
    assert [check.rule for check in result.rule_trace] == [
        "R1",
        "R2",
        "R3",
        "R3b",
        "R4",
        "R5",
        "R6",
        "R7",
    ]


class TestR1PolicyInactive:
    def test_incident_after_policy_end_is_recommended_for_rejection(self) -> None:
        claim = make_claim(incident_date=date(2027, 7, 1), reported_at=datetime(2027, 7, 1, 9))
        result = assess_claim(claim, make_policy(), NETWORK_GARAGE, [])
        assert result.status == ClaimStatus.REJECT_RECOMMENDED
        assert "POLICY_INACTIVE" in result.flags
        assert result.estimated_payable_inr == 0
        assert result.notifications == ("ACK",)

    def test_policy_dates_are_inclusive(self) -> None:
        claim = make_claim(incident_date=date(2027, 6, 30), reported_at=datetime(2027, 6, 30, 9))
        assert assess_claim(claim, make_policy(), NETWORK_GARAGE, []).matched_rule != "R1"

    def test_wins_over_exclusion(self) -> None:
        claim = make_claim(
            incident_date=date(2026, 6, 1),
            reported_at=datetime(2026, 6, 1, 9),
            declarations=make_declarations(alcohol_involved=True),
        )
        result = assess_claim(claim, make_policy(), NETWORK_GARAGE, [])
        assert result.matched_rule == "R1"
        assert "EXCLUSION" not in result.flags


@pytest.mark.parametrize(
    "declarations",
    [
        make_declarations(driver_had_valid_licence=False),
        make_declarations(alcohol_involved=True),
        make_declarations(commercial_use=True),
        make_declarations(cause="mechanical_breakdown"),
        make_declarations(cause="Electrical_Breakdown"),
        make_declarations(cause="wear_and_tear"),
    ],
)
def test_r2_each_exclusion_recommends_rejection(declarations: object) -> None:
    claim = make_claim(declarations=declarations)
    result = assess_claim(claim, make_policy(), NETWORK_GARAGE, [])
    assert result.status == ClaimStatus.REJECT_RECOMMENDED
    assert result.flags == ("EXCLUSION",)
    assert result.estimated_payable_inr == 0


def test_r2_keeps_b2_flags_computed_from_policy_terms() -> None:
    claim = make_claim(
        declarations=make_declarations(alcohol_involved=True),
        estimate=(EstimateLine("Body", "glass", 200_000),),
    )
    result = assess_claim(claim, make_policy(), NETWORK_GARAGE, [])
    assert set(result.flags) == {"HIGH_VALUE", "EXCLUSION"}
    assert result.estimated_payable_inr == 0


class TestR3Documents:
    def test_lists_exactly_the_missing_documents(self) -> None:
        claim = make_claim(documents_submitted=frozenset({"RC", "PHOTOS"}))
        result = assess_claim(claim, make_policy(), NETWORK_GARAGE, [])
        assert result.status == ClaimStatus.DOCS_PENDING
        assert result.missing_documents == ("DRIVING_LICENCE", "REPAIR_ESTIMATE")
        assert result.notifications == ("ACK", "DOCS_MISSING")
        assert result.estimated_payable_inr == 6_750

    def test_wins_over_senior_review_for_theft(self) -> None:
        claim = make_claim(claim_type=ClaimType.THEFT, documents_submitted=frozenset({"RC"}))
        result = assess_claim(claim, make_policy(), None, [])
        assert result.status == ClaimStatus.DOCS_PENDING
        assert result.missing_documents == ("DRIVING_LICENCE", "FIR", "BOTH_KEYS")


class TestR4SeniorReview:
    def test_theft_goes_to_senior_review(self) -> None:
        claim = make_claim(
            claim_type=ClaimType.THEFT,
            documents_submitted=frozenset({"RC", "DRIVING_LICENCE", "FIR", "BOTH_KEYS"}),
            estimate=(EstimateLine("Vehicle", "total", 400_000),),
        )
        result = assess_claim(claim, make_policy(), None, [])
        assert result.status == ClaimStatus.SENIOR_REVIEW
        assert result.flags == ("HIGH_VALUE",)
        assert result.estimated_payable_inr == 399_000

    def test_small_theft_still_goes_to_senior_review(self) -> None:
        claim = make_claim(
            claim_type=ClaimType.THEFT,
            documents_submitted=frozenset({"RC", "DRIVING_LICENCE", "FIR", "BOTH_KEYS"}),
            estimate=(),
        )
        result = assess_claim(claim, make_policy(idv_inr=90_000), None, [])
        assert result.status == ClaimStatus.SENIOR_REVIEW
        assert result.flags == ()

    def test_total_loss_candidate_is_strictly_over_75_percent_of_idv(self) -> None:
        at_limit = make_claim(estimate=(EstimateLine("Body", "metal", 300_000),))
        over = make_claim(estimate=(EstimateLine("Body", "metal", 300_001),))
        policy = make_policy(idv_inr=400_000)
        assert (
            "TOTAL_LOSS_CANDIDATE" not in assess_claim(at_limit, policy, NETWORK_GARAGE, []).flags
        )
        result = assess_claim(over, policy, NETWORK_GARAGE, [])
        assert "TOTAL_LOSS_CANDIDATE" in result.flags
        assert result.status == ClaimStatus.SENIOR_REVIEW

    def test_high_value_is_strictly_over_one_lakh(self) -> None:
        at_limit = make_claim(estimate=(EstimateLine("Glass", "glass", 101_000),))
        over = make_claim(estimate=(EstimateLine("Glass", "glass", 101_001),))
        assert assess_claim(at_limit, make_policy(), NETWORK_GARAGE, []).flags == ()
        assert assess_claim(over, make_policy(), NETWORK_GARAGE, []).flags == ("HIGH_VALUE",)


class TestR5ManualReview:
    def test_early_claim_inside_15_days(self) -> None:
        claim = make_claim(incident_date=date(2026, 7, 15), reported_at=datetime(2026, 7, 15, 9))
        result = assess_claim(claim, make_policy(), NETWORK_GARAGE, [])
        assert result.flags == ("EARLY_CLAIM",)
        assert result.status == ClaimStatus.MANUAL_REVIEW

    def test_day_15_is_not_early(self) -> None:
        claim = make_claim(incident_date=date(2026, 7, 16), reported_at=datetime(2026, 7, 16, 9))
        assert "EARLY_CLAIM" not in assess_claim(claim, make_policy(), NETWORK_GARAGE, []).flags

    def test_late_intimation_after_7_days(self) -> None:
        on_time = make_claim(reported_at=datetime(2026, 12, 8, 23, 59))
        late = make_claim(reported_at=datetime(2026, 12, 9, 0, 1))
        assert assess_claim(on_time, make_policy(), NETWORK_GARAGE, []).flags == ()
        assert assess_claim(late, make_policy(), NETWORK_GARAGE, []).flags == ("LATE_INTIMATION",)

    def test_duplicate_within_3_days_inclusive(self) -> None:
        prior = make_prior("P-1", date(2026, 11, 28), ClaimStatus.MANUAL_REVIEW)
        result = assess_claim(make_claim(), make_policy(), NETWORK_GARAGE, [prior])
        assert result.flags == ("DUPLICATE_SUSPECTED",)
        assert result.status == ClaimStatus.MANUAL_REVIEW

    @pytest.mark.parametrize(
        "status", [ClaimStatus.REJECTED, ClaimStatus.AUTO_CLOSED, ClaimStatus.WITHDRAWN]
    )
    def test_closed_claims_are_not_duplicates(self, status: ClaimStatus) -> None:
        prior = make_prior("P-1", date(2026, 12, 1), status)
        assert assess_claim(make_claim(), make_policy(), NETWORK_GARAGE, [prior]).flags == ()

    def test_claim_never_duplicates_itself(self) -> None:
        itself = make_prior("T-1", date(2026, 12, 1), ClaimStatus.DOCS_PENDING)
        assert assess_claim(make_claim(), make_policy(), NETWORK_GARAGE, [itself]).flags == ()


class TestR6NcbAdvisory:
    def test_customer_decides_when_payout_is_below_ncb_at_stake(self) -> None:
        policy = make_policy(ncb_percent=50, base_od_premium_inr=16_000)  # stake 8,000
        result = assess_claim(make_claim(), policy, NETWORK_GARAGE, [])
        assert result.status == ClaimStatus.CUSTOMER_CONFIRMATION_PENDING
        assert result.flags == ("NCB_ADVISORY",)
        assert result.notifications == ("ACK", "NCB_ADVISORY")
        assert result.ncb_at_stake_inr == 8_000

    def test_equal_payout_and_stake_is_not_advisory(self) -> None:
        policy = make_policy(ncb_percent=50, base_od_premium_inr=13_500)  # stake 6,750
        assert assess_claim(make_claim(), policy, NETWORK_GARAGE, []).matched_rule == "R7"

    def test_re_triage_after_customer_proceeds_skips_r6(self) -> None:
        policy = make_policy(ncb_percent=50, base_od_premium_inr=16_000)
        options = TriageOptions(skip_ncb_advisory=True, acknowledge=False)
        result = assess_claim(make_claim(), policy, NETWORK_GARAGE, [], options)
        assert result.status == ClaimStatus.FAST_TRACK_APPROVED
        assert result.notifications == ("APPROVED",)


class TestR7AndR8:
    def test_outside_network_goes_to_manual_review(self) -> None:
        result = assess_claim(make_claim(), make_policy(), OUTSIDE_GARAGE, [])
        assert result.matched_rule == "R8"
        assert result.status == ClaimStatus.MANUAL_REVIEW

    def test_payout_of_exactly_25000_is_fast_tracked(self) -> None:
        claim = make_claim(estimate=(EstimateLine("Glass", "glass", 26_000),))
        assert assess_claim(claim, make_policy(), NETWORK_GARAGE, []).matched_rule == "R7"

    def test_payout_above_25000_goes_to_manual_review(self) -> None:
        claim = make_claim(estimate=(EstimateLine("Glass", "glass", 26_001),))
        assert assess_claim(claim, make_policy(), NETWORK_GARAGE, []).matched_rule == "R8"

    def test_zero_payout_is_never_fast_tracked(self) -> None:
        claim = make_claim(estimate=(EstimateLine("Clip", "glass", 900),))
        result = assess_claim(claim, make_policy(), NETWORK_GARAGE, [])
        assert result.status == ClaimStatus.MANUAL_REVIEW
        assert result.estimated_payable_inr == 0

    def test_zero_dep_exhausted_flag_is_reported_on_fast_track(self) -> None:
        policy = make_policy(zero_dep_addon=True)
        priors = [make_prior("P-1"), make_prior("P-2", date(2026, 11, 1))]
        result = assess_claim(make_claim(), policy, NETWORK_GARAGE, priors)
        assert result.flags == ("ZERO_DEP_EXHAUSTED",)
        assert result.status == ClaimStatus.FAST_TRACK_APPROVED
