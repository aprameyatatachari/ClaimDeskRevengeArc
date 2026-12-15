"""Signed customer sessions: one account, with one of its policies active (Part D6.3)."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Annotated

from fastapi import Cookie, Depends, Response
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from app.config.settings import Settings, get_settings
from app.features.auth import repository as users
from app.features.auth.roles import Role
from app.features.customer_session import repository
from app.shared.dependencies import Connection
from app.shared.errors import UnauthorizedError

SESSION_COOKIE = "claimdesk_session"
# Versioned so cookies from the old policy-number sign-in stop working.
SESSION_SALT = "claimdesk.customer-session.v2"
SIGN_IN_FIRST = "Please sign in first."


@dataclass(frozen=True)
class CustomerSession:
    """The signed-in account and the policy it is looking at."""

    user_id: str
    policy_no: str


def _serializer(settings: Settings) -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(settings.session_secret, salt=SESSION_SALT)


def set_session_cookie(response: Response, session: CustomerSession, settings: Settings) -> None:
    """Sign the customer in on this browser, looking at ``session.policy_no``."""
    token = _serializer(settings).dumps(
        {"user_id": session.user_id, "policy_no": session.policy_no}
    )
    response.set_cookie(
        SESSION_COOKIE,
        str(token),
        max_age=settings.session_ttl_seconds,
        httponly=True,
        samesite="lax",
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(SESSION_COOKIE)


def read_session_token(token: str, settings: Settings) -> CustomerSession:
    """Return the session in a valid token.

    Raises:
        UnauthorizedError: the token is tampered with, expired or from an older version.
    """
    try:
        payload = _serializer(settings).loads(token, max_age=settings.session_ttl_seconds)
    except SignatureExpired as error:
        raise UnauthorizedError("Your session expired. Please sign in again.") from error
    except BadSignature as error:
        raise UnauthorizedError(SIGN_IN_FIRST) from error
    if not isinstance(payload, dict):
        raise UnauthorizedError(SIGN_IN_FIRST)
    user_id, policy_no = payload.get("user_id"), payload.get("policy_no")
    if not isinstance(user_id, str) or not isinstance(policy_no, str):
        raise UnauthorizedError(SIGN_IN_FIRST)
    return CustomerSession(user_id=user_id, policy_no=policy_no)


def current_customer(
    settings: Annotated[Settings, Depends(get_settings)],
    connection: Connection,
    claimdesk_session: Annotated[str | None, Cookie()] = None,
) -> CustomerSession:
    """FastAPI dependency: the signed-in customer and their active policy.

    The account and the policy link are checked on every request, so switching the
    account off or moving the policy elsewhere ends access at once.

    Raises:
        UnauthorizedError: nobody is signed in, the account is off, or the policy is no
            longer theirs.
    """
    if not claimdesk_session:
        raise UnauthorizedError(SIGN_IN_FIRST)
    session = read_session_token(claimdesk_session, settings)
    user = users.get_user(connection, session.user_id)
    if user is None or not user.is_active or user.role != Role.CUSTOMER:
        raise UnauthorizedError(SIGN_IN_FIRST)
    if repository.owner_of(connection, session.policy_no) != user.user_id:
        raise UnauthorizedError("That policy is no longer on your account. Please sign in again.")
    return session


Customer = Annotated[CustomerSession, Depends(current_customer)]


def current_policy_no(customer: Customer) -> str:
    """FastAPI dependency: the signed-in customer's active policy number."""
    return customer.policy_no
