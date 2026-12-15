"""Cashless claims filed without an estimate wait for the partner garage's quotation."""

from app.features.engine import (
    ClaimStatus,
    ClaimType,
    EstimateLine,
    assess_claim,
    awaits_garage_quote,
)
from tests.engine.factories import (
    NETWORK_GARAGE,
    OUTSIDE_GARAGE,
    make_claim,
    make_declarations,
    make_policy,
)

CUSTOMER_DOCUMENTS = frozenset({"RC", "DRIVING_LICENCE", "PHOTOS"})


def test_a_cashless_claim_without_an_estimate_waits_for_the_garage() -> None:
    claim = make_claim(estimate=(), documents_submitted=CUSTOMER_DOCUMENTS)

    result = assess_claim(claim, make_policy(), NETWORK_GARAGE, [])

    assert result.status == ClaimStatus.AWAITING_GARAGE_QUOTE
    assert result.matched_rule == "R3b"
    assert result.missing_documents == ()
    assert result.notifications == ("ACK", "GARAGE_QUOTE_PENDING")
    assert "NCB_ADVISORY" not in result.flags


def test_the_garage_supplies_the_estimate_so_the_customer_is_not_asked() -> None:
    claim = make_claim(estimate=(), documents_submitted=frozenset({"RC"}))

    result = assess_claim(claim, make_policy(), NETWORK_GARAGE, [])

    assert result.status == ClaimStatus.DOCS_PENDING
    assert "REPAIR_ESTIMATE" not in result.missing_documents
    assert set(result.missing_documents) == {"DRIVING_LICENCE", "PHOTOS"}


def test_a_cashless_claim_with_estimate_lines_follows_the_usual_rules() -> None:
    # Practice claim PC-2: lines but no estimate document still asks for the document.
    claim = make_claim(documents_submitted=CUSTOMER_DOCUMENTS)

    result = assess_claim(claim, make_policy(), NETWORK_GARAGE, [])

    assert result.status == ClaimStatus.DOCS_PENDING
    assert result.missing_documents == ("REPAIR_ESTIMATE",)


def test_a_non_network_garage_still_needs_the_customers_estimate() -> None:
    claim = make_claim(estimate=(), documents_submitted=CUSTOMER_DOCUMENTS)

    result = assess_claim(claim, make_policy(), OUTSIDE_GARAGE, [])

    assert result.status == ClaimStatus.DOCS_PENDING
    assert result.missing_documents == ("REPAIR_ESTIMATE",)


def test_exclusions_still_win_over_waiting_for_the_garage() -> None:
    claim = make_claim(
        estimate=(),
        documents_submitted=CUSTOMER_DOCUMENTS,
        declarations=make_declarations(alcohol_involved=True),
    )

    assert assess_claim(claim, make_policy(), NETWORK_GARAGE, []).matched_rule == "R2"


def test_awaits_garage_quote_only_for_cashless_repairs_with_no_lines() -> None:
    line = EstimateLine(item="Bumper", part_type="plastic", amount_inr=5000)

    assert awaits_garage_quote(make_claim(estimate=()), NETWORK_GARAGE)
    assert not awaits_garage_quote(make_claim(estimate=(line,)), NETWORK_GARAGE)
    assert not awaits_garage_quote(make_claim(estimate=()), OUTSIDE_GARAGE)
    assert not awaits_garage_quote(make_claim(estimate=()), None)
    theft = make_claim(claim_type=ClaimType.THEFT, estimate=())
    assert not awaits_garage_quote(theft, NETWORK_GARAGE)
