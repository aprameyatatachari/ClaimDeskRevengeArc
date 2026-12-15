"""Staff sign-in for the ops app: /api/staff/session."""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Response, status
from pydantic import BaseModel, Field

from app.features.auth.passwords import MAX_PASSWORD_LENGTH
from app.features.auth.repository import UserRecord
from app.features.auth.roles import is_staff
from app.features.auth.service import authenticate
from app.features.auth.staff_session import Staff, clear_staff_cookie, set_staff_cookie
from app.shared.clock import now_ist
from app.shared.dependencies import AppSettings, Connection

MAX_EMAIL_LENGTH = 254

router = APIRouter(prefix="/api/staff", tags=["staff"])


class SignInIn(BaseModel):
    email: Annotated[str, Field(min_length=3, max_length=MAX_EMAIL_LENGTH)]
    password: Annotated[str, Field(min_length=1, max_length=MAX_PASSWORD_LENGTH)]


def staff_view(user: UserRecord) -> dict[str, Any]:
    """What the ops app shows about the signed-in person. Never the hash."""
    return {
        "user_id": user.user_id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role.value,
    }


@router.post("/session")
def sign_in(
    body: SignInIn, response: Response, connection: Connection, settings: AppSettings
) -> dict[str, Any]:
    """Sign in with email and password. Sets the staff session cookie."""
    user = authenticate(connection, body.email, body.password, now_ist(), allowed=is_staff)
    set_staff_cookie(response, user.user_id, settings)
    return staff_view(user)


@router.get("/session")
def read_session(staff: Staff) -> dict[str, Any]:
    return staff_view(staff)


@router.delete("/session", status_code=status.HTTP_204_NO_CONTENT)
def sign_out(response: Response) -> None:
    clear_staff_cookie(response)
