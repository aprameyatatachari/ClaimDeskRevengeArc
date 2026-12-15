"""Customer sign-up, sign-in and policy switching: /api/customer/session and friends."""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Response, status
from pydantic import BaseModel, Field, field_validator

from app.features.auth.passwords import MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH
from app.features.claims import views
from app.features.customer_session import repository, service
from app.features.customer_session.session import (
    Customer,
    CustomerSession,
    clear_session_cookie,
    set_session_cookie,
)
from app.features.engine import ncb_at_stake_inr
from app.features.reference.repository import get_policy
from app.shared.clock import now_ist
from app.shared.database import transaction
from app.shared.dependencies import AppSettings, Connection
from app.shared.errors import UnauthorizedError

MAX_EMAIL_LENGTH = 254
MAX_NAME_LENGTH = 80
EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"

router = APIRouter(prefix="/api/customer", tags=["customer"])

Email = Annotated[str, Field(max_length=MAX_EMAIL_LENGTH, pattern=EMAIL_PATTERN)]
PolicyNumber = Annotated[str, Field(min_length=1, max_length=40)]
Registration = Annotated[str, Field(min_length=1, max_length=20)]


class SignInIn(BaseModel):
    email: Annotated[str, Field(min_length=3, max_length=MAX_EMAIL_LENGTH)]
    password: Annotated[str, Field(min_length=1, max_length=MAX_PASSWORD_LENGTH)]


class RegisterIn(BaseModel):
    full_name: Annotated[str, Field(min_length=1, max_length=MAX_NAME_LENGTH)]
    email: Email
    password: Annotated[str, Field(min_length=MIN_PASSWORD_LENGTH, max_length=MAX_PASSWORD_LENGTH)]
    policy_no: PolicyNumber
    reg_no: Registration

    @field_validator("full_name", "email")
    @classmethod
    def strip(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("can't be blank")
        return stripped


class PolicyIn(BaseModel):
    policy_no: PolicyNumber
    reg_no: Registration


class SwitchIn(BaseModel):
    policy_no: PolicyNumber


def _session_view(connection: Connection, session: CustomerSession) -> dict[str, Any]:
    """The account, its active policy, and the other policies it can switch to."""
    account = service.load_account(connection, session.user_id)
    policy = get_policy(connection, session.policy_no)
    if policy is None:
        raise UnauthorizedError("Please sign in again.")
    held = [
        get_policy(connection, number)
        for number in repository.policies_of(connection, account.user_id)
    ]
    return {
        "account": {
            "user_id": account.user_id,
            "email": account.email,
            "full_name": account.full_name,
        },
        "policy": views.policy_view(policy),
        "policies": [
            {
                "policy_no": item.terms.policy_no,
                "make_model": item.make_model,
                "reg_no": item.terms.reg_no,
            }
            for item in held
            if item is not None
        ],
        "ncb_at_stake_inr": ncb_at_stake_inr(policy.terms),
    }


def _open(
    response: Response, connection: Connection, session: CustomerSession, settings: AppSettings
) -> dict[str, Any]:
    set_session_cookie(response, session, settings)
    return _session_view(connection, session)


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(
    body: RegisterIn, response: Response, connection: Connection, settings: AppSettings
) -> dict[str, Any]:
    """Create an account with email and password, proving the policy with its registration."""
    with transaction(connection):
        session = service.register(
            connection,
            service.Registration(
                full_name=body.full_name,
                email=body.email,
                password=body.password,
                policy_no=body.policy_no,
                reg_no=body.reg_no,
            ),
            now_ist(),
        )
    return _open(response, connection, session, settings)


@router.post("/session")
def sign_in(
    body: SignInIn, response: Response, connection: Connection, settings: AppSettings
) -> dict[str, Any]:
    """Sign in with email and password. Opens the account's first policy."""
    session = service.sign_in(connection, body.email, body.password, now_ist())
    return _open(response, connection, session, settings)


@router.get("/session")
def read_session(customer: Customer, connection: Connection) -> dict[str, Any]:
    return _session_view(connection, customer)


@router.put("/session/policy")
def switch_policy(
    body: SwitchIn,
    customer: Customer,
    response: Response,
    connection: Connection,
    settings: AppSettings,
) -> dict[str, Any]:
    """Look at another policy on the same account."""
    session = service.switch_policy(connection, customer.user_id, body.policy_no)
    return _open(response, connection, session, settings)


@router.post("/policies", status_code=status.HTTP_201_CREATED)
def add_policy(
    body: PolicyIn,
    customer: Customer,
    response: Response,
    connection: Connection,
    settings: AppSettings,
) -> dict[str, Any]:
    """Add another policy to the account (number and registration must match) and open it."""
    with transaction(connection):
        session = service.add_policy(connection, customer.user_id, body.policy_no, body.reg_no)
    return _open(response, connection, session, settings)


@router.delete("/session", status_code=status.HTTP_204_NO_CONTENT)
def sign_out(response: Response) -> None:
    clear_session_cookie(response)
