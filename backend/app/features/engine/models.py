"""Value types and rule constants for the SureDrive rules engine.

The engine is pure: it takes these immutable values and returns new ones. It never
touches the database, the clock or the network, so every rule can be unit-tested.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime
from enum import StrEnum


class ClaimType(StrEnum):
    ACCIDENT = "accident"
    THEFT = "theft"
    FLOOD = "flood"
    GLASS = "glass"


class ClaimStatus(StrEnum):
    DOCS_PENDING = "DOCS_PENDING"
    # Cashless repair filed without an estimate: the partner garage sends the quotation.
    AWAITING_GARAGE_QUOTE = "AWAITING_GARAGE_QUOTE"
    MANUAL_REVIEW = "MANUAL_REVIEW"
    SENIOR_REVIEW = "SENIOR_REVIEW"
    CUSTOMER_CONFIRMATION_PENDING = "CUSTOMER_CONFIRMATION_PENDING"
    REJECT_RECOMMENDED = "REJECT_RECOMMENDED"
    FAST_TRACK_APPROVED = "FAST_TRACK_APPROVED"
    APPROVED = "APPROVED"
    SETTLED = "SETTLED"
    REJECTED = "REJECTED"
    AUTO_CLOSED = "AUTO_CLOSED"
    WITHDRAWN = "WITHDRAWN"


class Flag(StrEnum):
    EARLY_CLAIM = "EARLY_CLAIM"
    LATE_INTIMATION = "LATE_INTIMATION"
    DUPLICATE_SUSPECTED = "DUPLICATE_SUSPECTED"
    TOTAL_LOSS_CANDIDATE = "TOTAL_LOSS_CANDIDATE"
    HIGH_VALUE = "HIGH_VALUE"
    ZERO_DEP_EXHAUSTED = "ZERO_DEP_EXHAUSTED"
    NCB_ADVISORY = "NCB_ADVISORY"
    POLICY_INACTIVE = "POLICY_INACTIVE"
    EXCLUSION = "EXCLUSION"


class Template(StrEnum):
    """Notification templates written to the outbox (B4, plus human-triggered ones)."""

    ACK = "ACK"
    DOCS_MISSING = "DOCS_MISSING"
    GARAGE_QUOTE_PENDING = "GARAGE_QUOTE_PENDING"
    APPROVED = "APPROVED"
    NCB_ADVISORY = "NCB_ADVISORY"
    REMINDER = "REMINDER"
    AUTO_CLOSED = "AUTO_CLOSED"
    SLA_BREACH = "SLA_BREACH"
    REJECTED = "REJECTED"
    SETTLED = "SETTLED"
    UPDATE = "UPDATE"
    WITHDRAWN = "WITHDRAWN"


DEDUCTIBLE_INR = 1_000
FAST_TRACK_LIMIT_INR = 25_000
HIGH_VALUE_LIMIT_INR = 100_000
TOTAL_LOSS_SHARE_OF_IDV = 0.75
ZERO_DEP_CLAIM_LIMIT = 2
EARLY_CLAIM_DAYS = 15
LATE_INTIMATION_DAYS = 7
DUPLICATE_WINDOW_DAYS = 3

REQUIRED_DOCUMENTS: dict[ClaimType, tuple[str, ...]] = {
    ClaimType.ACCIDENT: ("RC", "DRIVING_LICENCE", "REPAIR_ESTIMATE", "PHOTOS"),
    ClaimType.THEFT: ("RC", "DRIVING_LICENCE", "FIR", "BOTH_KEYS"),
    ClaimType.FLOOD: ("RC", "PHOTOS", "REPAIR_ESTIMATE"),
    ClaimType.GLASS: ("RC", "PHOTOS", "REPAIR_ESTIMATE"),
}
KNOWN_DOCUMENTS = frozenset(doc for docs in REQUIRED_DOCUMENTS.values() for doc in docs)

# Flat depreciation by part type (M-4). Metal depends on car age; "total" is the
# theft placeholder line and never depreciates (Part D2.3).
FLAT_DEPRECIATION_PERCENT: dict[str, int] = {
    "plastic": 50,
    "rubber": 50,
    "fibreglass": 30,
    "glass": 0,
    "paint": 25,
    "labour": 0,
    "total": 0,
}
METAL = "metal"
PART_TYPES = frozenset({*FLAT_DEPRECIATION_PERCENT, METAL})

# (max full months inclusive, percent). Anything older uses METAL_OLDEST_PERCENT.
METAL_DEPRECIATION_BANDS: tuple[tuple[int, int], ...] = (
    (6, 0),
    (12, 5),
    (24, 10),
    (36, 15),
    (48, 25),
    (60, 35),
)
METAL_OLDEST_PERCENT = 40

EXCLUDED_CAUSES = frozenset({"mechanical_breakdown", "electrical_breakdown", "wear_and_tear"})

APPROVED_STATUSES = frozenset(
    {ClaimStatus.FAST_TRACK_APPROVED, ClaimStatus.APPROVED, ClaimStatus.SETTLED}
)
NOT_DUPLICATE_STATUSES = frozenset(
    {ClaimStatus.REJECTED, ClaimStatus.AUTO_CLOSED, ClaimStatus.WITHDRAWN}
)
REVIEW_STATUSES = frozenset({ClaimStatus.MANUAL_REVIEW, ClaimStatus.SENIOR_REVIEW})
TERMINAL_STATUSES = frozenset(
    {
        ClaimStatus.SETTLED,
        ClaimStatus.REJECTED,
        ClaimStatus.AUTO_CLOSED,
        ClaimStatus.WITHDRAWN,
    }
)


@dataclass(frozen=True)
class Policy:
    policy_no: str
    reg_no: str
    first_registration_date: date
    idv_inr: int
    start_date: date
    end_date: date
    zero_dep_addon: bool
    ncb_percent: int
    base_od_premium_inr: int


@dataclass(frozen=True)
class Garage:
    garage_id: str
    network: bool


@dataclass(frozen=True)
class EstimateLine:
    item: str
    part_type: str
    amount_inr: int


@dataclass(frozen=True)
class Declarations:
    driver_had_valid_licence: bool
    alcohol_involved: bool
    commercial_use: bool
    cause: str


@dataclass(frozen=True)
class ClaimInput:
    claim_id: str
    claim_type: ClaimType
    incident_date: date
    reported_at: datetime
    declarations: Declarations
    documents_submitted: frozenset[str]
    estimate: tuple[EstimateLine, ...]


@dataclass(frozen=True)
class PriorClaim:
    """Another claim on the same policy, as the flags and zero-dep rules see it."""

    claim_id: str
    incident_date: date
    status: ClaimStatus


@dataclass(frozen=True)
class PayoutLine:
    item: str
    part_type: str
    amount_inr: int
    depreciation_percent: int
    after_depreciation_inr: float


@dataclass(frozen=True)
class PayoutBreakdown:
    """How the payout estimate was built, line by line, for both apps to show."""

    method: str  # "theft" or "lines"
    car_age_months: int
    zero_dep_applied: bool
    approved_claims_this_year: int
    lines: tuple[PayoutLine, ...]
    gross_estimate_inr: int
    after_depreciation_inr: float
    deductible_inr: int
    idv_inr: int
    capped_at_idv: bool
    payout_inr: int


@dataclass(frozen=True)
class RuleCheck:
    rule: str
    matched: bool
    reason: str


@dataclass(frozen=True)
class Assessment:
    """The engine's full decision for one claim, including why."""

    status: ClaimStatus
    flags: tuple[str, ...]
    estimated_payable_inr: int
    missing_documents: tuple[str, ...]
    notifications: tuple[Template, ...]
    matched_rule: str
    reason: str
    ncb_at_stake_inr: int
    payout: PayoutBreakdown
    rule_trace: tuple[RuleCheck, ...] = field(default_factory=tuple)
