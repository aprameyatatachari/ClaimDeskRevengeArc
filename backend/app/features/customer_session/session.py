"""Signed, short-lived customer sessions scoped to one policy (Part D6.3)."""

from __future__ import annotations

from typing import Annotated

from fastapi import Cookie, Depends
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from app.config.settings import Settings, get_settings
from app.shared.errors import UnauthorizedError

SESSION_COOKIE = "claimdesk_session"
SESSION_SALT = "claimdesk.customer-session"


def _serializer(settings: Settings) -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(settings.session_secret, salt=SESSION_SALT)


def issue_session_token(policy_no: str, settings: Settings) -> str:
    """Sign a token that proves the bearer matched this policy's number and registration."""
    return str(_serializer(settings).dumps({"policy_no": policy_no}))


def read_session_token(token: str, settings: Settings) -> str:
    """Return the policy number in a valid token.

    Raises:
        UnauthorizedError: the token is missing, tampered with or expired.
    """
    try:
        payload = _serializer(settings).loads(token, max_age=settings.session_ttl_seconds)
    except SignatureExpired as error:
        raise UnauthorizedError("Your session expired. Look up your policy again.") from error
    except BadSignature as error:
        raise UnauthorizedError("Please look up your policy first.") from error
    policy_no = payload.get("policy_no") if isinstance(payload, dict) else None
    if not isinstance(policy_no, str):
        raise UnauthorizedError("Please look up your policy first.")
    return policy_no


def current_policy_no(
    settings: Annotated[Settings, Depends(get_settings)],
    claimdesk_session: Annotated[str | None, Cookie()] = None,
) -> str:
    """FastAPI dependency: the policy number of the signed-in customer."""
    if not claimdesk_session:
        raise UnauthorizedError("Please look up your policy first.")
    return read_session_token(claimdesk_session, settings)
