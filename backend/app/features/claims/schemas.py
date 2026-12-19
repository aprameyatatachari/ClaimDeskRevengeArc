"""Request and response models for the claims API.

Field names follow the API contract (Part C) and the practice data exactly.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Annotated, Any

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.features.claims.escalation import EscalationTag
from app.features.engine import (
    KNOWN_DOCUMENTS,
    PART_TYPES,
    ClaimStatus,
    ClaimType,
    Declarations,
    EstimateLine,
)

MAX_DESCRIPTION_LENGTH = 2_000
MAX_RATING_COMMENT_LENGTH = 500
MAX_ITEM_LENGTH = 120
MAX_ESTIMATE_LINES = 50
MAX_AMOUNT_INR = 100_000_000
THEFT_ONLY_PART_TYPE = "total"


class EstimateLineIn(BaseModel):
    item: Annotated[str, Field(min_length=1, max_length=MAX_ITEM_LENGTH)]
    part_type: str
    amount_inr: Annotated[int, Field(gt=0, le=MAX_AMOUNT_INR)]

    @field_validator("item")
    @classmethod
    def strip_item(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("describe the part or work")
        return stripped

    @field_validator("part_type")
    @classmethod
    def known_part_type(cls, value: str) -> str:
        normalized = value.strip().lower()
        if normalized not in PART_TYPES:
            raise ValueError(f"unknown part type; use one of {sorted(PART_TYPES)}")
        return normalized

    def to_engine(self) -> EstimateLine:
        return EstimateLine(item=self.item, part_type=self.part_type, amount_inr=self.amount_inr)


class DeclarationsIn(BaseModel):
    driver_had_valid_licence: bool
    alcohol_involved: bool
    commercial_use: bool
    cause: Annotated[str, Field(min_length=1, max_length=60)]

    def to_engine(self) -> Declarations:
        return Declarations(
            driver_had_valid_licence=self.driver_had_valid_licence,
            alcohol_involved=self.alcohol_involved,
            commercial_use=self.commercial_use,
            cause=self.cause.strip().lower(),
        )


def _normalize_documents(values: list[str]) -> list[str]:
    normalized = sorted({value.strip().upper() for value in values})
    unknown = [value for value in normalized if value not in KNOWN_DOCUMENTS]
    if unknown:
        raise ValueError(f"unknown document types {unknown}; use {sorted(KNOWN_DOCUMENTS)}")
    return normalized


class ClaimDetailsIn(BaseModel):
    """The incident and repair details shared by every way of filing."""

    claim_type: ClaimType
    incident_date: date
    garage_id: str | None = None
    description: Annotated[str, Field(max_length=MAX_DESCRIPTION_LENGTH)] = ""
    declarations: DeclarationsIn
    documents_submitted: list[str] = Field(default_factory=list)
    estimate: Annotated[list[EstimateLineIn], Field(max_length=MAX_ESTIMATE_LINES)] = Field(
        default_factory=list
    )

    @field_validator("documents_submitted")
    @classmethod
    def known_documents(cls, values: list[str]) -> list[str]:
        return _normalize_documents(values)

    @field_validator("garage_id")
    @classmethod
    def normalize_garage(cls, value: str | None) -> str | None:
        return value.strip().upper() if value and value.strip() else None

    @model_validator(mode="after")
    def total_line_only_for_theft(self) -> ClaimDetailsIn:
        has_total = any(line.part_type == THEFT_ONLY_PART_TYPE for line in self.estimate)
        if has_total and self.claim_type != ClaimType.THEFT:
            raise ValueError("part type 'total' is only allowed on theft claims")
        return self


class ClaimIn(ClaimDetailsIn):
    """One claim, shaped like an entry in practice_claims.json (POST /api/claims)."""

    model_config = ConfigDict(extra="ignore")

    claim_id: Annotated[str, Field(min_length=1, max_length=40)] | None = None
    policy_no: Annotated[str, Field(min_length=1, max_length=40)]
    reg_no: str | None = None
    reported_at: datetime | None = None

    @field_validator("reported_at")
    @classmethod
    def naive_ist(cls, value: datetime | None) -> datetime | None:
        if value is not None and value.tzinfo is not None:
            raise ValueError("send IST timestamps without a timezone suffix")
        return value


class SeedClaimIn(ClaimIn):
    """A seed claim: a filed claim plus the state it is already in."""

    claim_id: Annotated[str, Field(min_length=1, max_length=40)]
    reported_at: datetime
    status: ClaimStatus
    status_updated_at: datetime
    reminders_sent: int = 0
    last_reminder_at: datetime | None = None
    approved_amount_inr: int | None = None


class ContractClaimOut(BaseModel):
    """The Part C response, plus the reason so callers can see why."""

    claim_id: str
    status: str
    flags: list[str]
    estimated_payable_inr: int
    missing_documents: list[str]
    notifications: list[str]
    matched_rule: str
    reason: str


class CustomerClaimIn(ClaimDetailsIn):
    """A claim filed from the customer app. The policy comes from the session.

    ``ncb_acknowledged`` is True when the app warned that the payout is less than the
    no-claim bonus at stake and the customer chose to send anyway, so triage must not
    ask the same question again after filing.
    """

    ncb_acknowledged: bool = False

    @field_validator("documents_submitted")
    @classmethod
    def photos_come_from_uploads(cls, values: list[str]) -> list[str]:
        # PHOTOS is only ticked by a real upload (Part D3.8).
        return [value for value in _normalize_documents(values) if value != "PHOTOS"]


class EstimatePreviewIn(BaseModel):
    claim_type: ClaimType
    incident_date: date
    estimate: Annotated[list[EstimateLineIn], Field(max_length=MAX_ESTIMATE_LINES)] = Field(
        default_factory=list
    )


class DocumentsIn(BaseModel):
    documents: Annotated[list[str], Field(min_length=1)]

    @field_validator("documents")
    @classmethod
    def known_documents(cls, values: list[str]) -> list[str]:
        return [value for value in _normalize_documents(values) if value != "PHOTOS"]


class NcbDecisionIn(BaseModel):
    choice: Annotated[str, Field(pattern="^(proceed|withdraw)$")]


class GarageQuoteIn(BaseModel):
    """The partner garage's quotation for a cashless claim."""

    estimate: Annotated[list[EstimateLineIn], Field(min_length=1, max_length=MAX_ESTIMATE_LINES)]


class RatingIn(BaseModel):
    """How the customer rates the way their claim was handled, 1 (very poor) to 5 (very good)."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    score: Annotated[int, Field(ge=1, le=5, strict=True)]
    comment: Annotated[str, Field(max_length=MAX_RATING_COMMENT_LENGTH)] = ""


class OpsUpdateIn(BaseModel):
    """An ops change: any mix of status, amount, requested documents, messages and an
    escalation tag (required when moving to SENIOR_REVIEW)."""

    status: ClaimStatus | None = None
    approved_amount_inr: Annotated[int, Field(gt=0)] | None = None
    requested_documents: list[str] | None = None
    public_message: Annotated[str, Field(max_length=MAX_DESCRIPTION_LENGTH)] | None = None
    internal_note: Annotated[str, Field(max_length=MAX_DESCRIPTION_LENGTH)] | None = None
    escalation_tag: EscalationTag | None = None

    @field_validator("requested_documents")
    @classmethod
    def known_documents(cls, values: list[str] | None) -> list[str] | None:
        return None if values is None else _normalize_documents(values)

    @field_validator("public_message", "internal_note")
    @classmethod
    def blank_is_none(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None

    @model_validator(mode="after")
    def something_to_do(self) -> OpsUpdateIn:
        fields: dict[str, Any] = self.model_dump(exclude_none=True)
        if not fields:
            raise ValueError("send a status change, a message or a note")
        return self
