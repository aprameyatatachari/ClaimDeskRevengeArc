"""Builders for engine test data. Defaults describe a clean, fast-trackable claim."""

from __future__ import annotations

from dataclasses import replace
from datetime import date, datetime
from typing import Any

from app.features.engine import (
    ClaimInput,
    ClaimStatus,
    ClaimType,
    Declarations,
    EstimateLine,
    Garage,
    Policy,
    PriorClaim,
    SlaClaimState,
)

ALL_ACCIDENT_DOCS = frozenset({"RC", "DRIVING_LICENCE", "REPAIR_ESTIMATE", "PHOTOS"})


def make_policy(**overrides: Any) -> Policy:
    policy = Policy(
        policy_no="MP-9001",
        reg_no="KA-01-AA-0001",
        first_registration_date=date(2019, 7, 1),
        idv_inr=400_000,
        start_date=date(2026, 7, 1),
        end_date=date(2027, 6, 30),
        zero_dep_addon=False,
        ncb_percent=0,
        base_od_premium_inr=8_000,
    )
    return replace(policy, **overrides)


def make_declarations(**overrides: Any) -> Declarations:
    declarations = Declarations(
        driver_had_valid_licence=True,
        alcohol_involved=False,
        commercial_use=False,
        cause="collision",
    )
    return replace(declarations, **overrides)


def make_claim(**overrides: Any) -> ClaimInput:
    claim = ClaimInput(
        claim_id="T-1",
        claim_type=ClaimType.ACCIDENT,
        incident_date=date(2026, 12, 1),
        reported_at=datetime(2026, 12, 1, 20, 0),
        declarations=make_declarations(),
        documents_submitted=ALL_ACCIDENT_DOCS,
        estimate=(
            EstimateLine("Rear bumper", "plastic", 7_000),
            EstimateLine("Paint", "paint", 3_000),
            EstimateLine("Labour", "labour", 2_000),
        ),
    )
    return replace(claim, **overrides)


def make_prior(
    claim_id: str = "P-1",
    incident_date: date = date(2026, 10, 1),
    status: ClaimStatus = ClaimStatus.SETTLED,
) -> PriorClaim:
    return PriorClaim(claim_id=claim_id, incident_date=incident_date, status=status)


NETWORK_GARAGE = Garage(garage_id="G-01", network=True)
OUTSIDE_GARAGE = Garage(garage_id="G-02", network=False)


def make_sla_state(**overrides: Any) -> SlaClaimState:
    state = SlaClaimState(
        claim_id="CL-1",
        status=ClaimStatus.DOCS_PENDING,
        status_updated_at=datetime(2026, 12, 1, 10, 0),
        reminders_sent=0,
        last_reminder_at=None,
        breach_alerted=False,
    )
    return replace(state, **overrides)
