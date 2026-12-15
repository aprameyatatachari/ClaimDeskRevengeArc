"""Request bodies for the admin console, validated at the edge."""

from __future__ import annotations

from datetime import date
from typing import Annotated

from pydantic import BaseModel, Field, field_validator, model_validator

from app.features.auth.passwords import MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH
from app.features.reference.repository import PolicyFields

# The no-claim bonus ladder in the SureDrive policy.
NCB_STEPS = frozenset({0, 20, 25, 35, 45, 50})
MAX_EMAIL_LENGTH = 254
EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"

ShortText = Annotated[str, Field(min_length=1, max_length=80)]
Rupees = Annotated[int, Field(gt=0, le=100_000_000)]
Email = Annotated[str, Field(max_length=MAX_EMAIL_LENGTH, pattern=EMAIL_PATTERN)]
Password = Annotated[str, Field(min_length=MIN_PASSWORD_LENGTH, max_length=MAX_PASSWORD_LENGTH)]


class _Stripped(BaseModel):
    @field_validator("*", mode="before")
    @classmethod
    def strip_text(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class PolicyIn(_Stripped):
    holder_first_name: ShortText
    city: ShortText
    make_model: ShortText
    reg_no: Annotated[str, Field(min_length=4, max_length=20)]
    first_registration_date: date
    idv_inr: Rupees
    start_date: date
    end_date: date
    zero_dep_addon: bool
    ncb_percent: int
    base_od_premium_inr: Rupees

    @field_validator("ncb_percent")
    @classmethod
    def on_the_ladder(cls, value: int) -> int:
        if value not in NCB_STEPS:
            steps = ", ".join(str(step) for step in sorted(NCB_STEPS))
            raise ValueError(f"must be one of {steps}")
        return value

    @model_validator(mode="after")
    def dates_in_order(self) -> PolicyIn:
        if self.end_date <= self.start_date:
            raise ValueError("the policy must end after it starts")
        if self.first_registration_date > self.start_date:
            raise ValueError("the vehicle must be registered before the policy starts")
        return self

    def to_fields(self) -> PolicyFields:
        return PolicyFields(**self.model_dump())


class GarageIn(_Stripped):
    name: ShortText
    city: ShortText
    network: bool


class GarageUpdateIn(GarageIn):
    active: bool


class CustomerIn(_Stripped):
    full_name: ShortText
    email: Email
    password: Password
    policy_nos: Annotated[list[str], Field(min_length=1, max_length=20)]


class CustomerUpdateIn(_Stripped):
    full_name: ShortText | None = None
    email: Email | None = None
    is_active: bool | None = None
    # Setting a password is how an admin resets a forgotten one.
    password: Password | None = None


class LinkPolicyIn(_Stripped):
    policy_no: Annotated[str, Field(min_length=1, max_length=40)]
