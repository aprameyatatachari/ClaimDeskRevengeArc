"""Signed staff sessions for the ops app, and the role checks routes depend on."""

from __future__ import annotations

from collections.abc import Callable
from typing import Annotated

from fastapi import Cookie, Depends, Response
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

from app.config.settings import Settings, get_settings
from app.features.auth import repository
from app.features.auth.repository import UserRecord
from app.features.auth.roles import Role, has_at_least, is_staff
from app.shared.dependencies import Connection
from app.shared.errors import ForbiddenError, UnauthorizedError

STAFF_COOKIE = "claimdesk_staff"
STAFF_SALT = "claimdesk.staff-session"
SIGN_IN_FIRST = "Please sign in to the ops desk."

ROLE_NAMES: dict[Role, str] = {
    Role.OPS: "ops",
    Role.SENIOR_OPS: "senior ops",
    Role.ADMIN: "an administrator",
}


def _serializer(settings: Settings) -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(settings.session_secret, salt=STAFF_SALT)


def set_staff_cookie(response: Response, user_id: str, settings: Settings) -> None:
    """Sign the user in on this browser."""
    response.set_cookie(
        STAFF_COOKIE,
        str(_serializer(settings).dumps({"user_id": user_id})),
        max_age=settings.staff_session_ttl_seconds,
        httponly=True,
        samesite="lax",
    )


def clear_staff_cookie(response: Response) -> None:
    response.delete_cookie(STAFF_COOKIE)


def _read_user_id(token: str, settings: Settings) -> str:
    try:
        payload = _serializer(settings).loads(token, max_age=settings.staff_session_ttl_seconds)
    except SignatureExpired as error:
        raise UnauthorizedError("Your session expired. Please sign in again.") from error
    except BadSignature as error:
        raise UnauthorizedError(SIGN_IN_FIRST) from error
    user_id = payload.get("user_id") if isinstance(payload, dict) else None
    if not isinstance(user_id, str):
        raise UnauthorizedError(SIGN_IN_FIRST)
    return user_id


def current_staff(
    settings: Annotated[Settings, Depends(get_settings)],
    connection: Connection,
    claimdesk_staff: Annotated[str | None, Cookie()] = None,
) -> UserRecord:
    """FastAPI dependency: the signed-in staff member.

    The account is read on every request, so switching it off or changing its role
    takes effect at once rather than when the cookie expires.

    Raises:
        UnauthorizedError: nobody is signed in, or the account is gone or switched off.
    """
    if not claimdesk_staff:
        raise UnauthorizedError(SIGN_IN_FIRST)
    user = repository.get_user(connection, _read_user_id(claimdesk_staff, settings))
    if user is None or not user.is_active or not is_staff(user.role):
        raise UnauthorizedError(SIGN_IN_FIRST)
    return user


Staff = Annotated[UserRecord, Depends(current_staff)]


def require_role(minimum: Role) -> Callable[[UserRecord], UserRecord]:
    """A dependency that lets through staff at ``minimum`` or above on the role ladder."""

    def check(staff: Staff) -> UserRecord:
        if not has_at_least(staff.role, minimum):
            raise ForbiddenError(f"Only {ROLE_NAMES[minimum]} can do this.")
        return staff

    return check
