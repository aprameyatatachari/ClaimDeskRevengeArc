"""The few ClaimDesk API calls the seeder makes, with every response validated."""

from __future__ import annotations

import json
from datetime import date
from typing import Any

import httpx
from pydantic import BaseModel, ValidationError

from scripts.seed_dummy_claims.accounts import AccountSpec

HTTP_CREATED = 201
HTTP_CONFLICT = 409


class ApiError(RuntimeError):
    """The backend refused a call or answered with something unexpected."""


class PolicyTakenError(ApiError):
    """Another account already holds the policy."""


class _SessionPolicy(BaseModel):
    policy_no: str


class _Session(BaseModel):
    policy: _SessionPolicy


class _ClaimSummary(BaseModel):
    claim_id: str
    incident_date: date


class FiledClaim(BaseModel):
    """What the customer sees right after filing."""

    claim_id: str
    status: str
    status_label: str


class OpsRow(BaseModel):
    """One ops queue row: the engine's decision for a claim."""

    claim_id: str
    status: str
    matched_rule: str | None = None
    reason: str | None = None


class _OpsQueue(BaseModel):
    claims: list[OpsRow]


def _detail(response: httpx.Response) -> str:
    try:
        body = response.json()
    except json.JSONDecodeError:
        return response.text[:200]
    detail = body.get("detail") if isinstance(body, dict) else body
    return detail if isinstance(detail, str) else json.dumps(detail)[:300]


def _parse[ModelT: BaseModel](
    model: type[ModelT], response: httpx.Response, expected_status: int
) -> ModelT:
    if response.status_code != expected_status:
        raise ApiError(
            f"{response.request.method} {response.request.url.path} returned "
            f"{response.status_code}: {_detail(response)}"
        )
    try:
        return model.model_validate(response.json())
    except (ValidationError, json.JSONDecodeError) as error:
        raise ApiError(f"Unexpected response from {response.request.url.path}: {error}") from error


class ClaimDeskApi:
    """Customer and staff calls over one HTTP client. Each sign-in replaces the last."""

    def __init__(self, client: httpx.Client) -> None:
        self._client = client

    def register(self, account: AccountSpec) -> None:
        """Create the account and sign in to it.

        Raises:
            PolicyTakenError: another account holds the policy.
            ApiError: any other refusal, such as an email already in use.
        """
        self._client.cookies.clear()
        body = {
            "full_name": account.full_name,
            "email": account.email,
            "password": account.password,
            "policy_no": account.policy.policy_no,
            "reg_no": account.policy.reg_no,
        }
        response = self._client.post("/api/customer/register", json=body)
        if response.status_code == HTTP_CONFLICT and "policy" in _detail(response).lower():
            raise PolicyTakenError(_detail(response))
        session = _parse(_Session, response, HTTP_CREATED)
        if session.policy.policy_no != account.policy.policy_no:
            raise ApiError(f"Registered on {session.policy.policy_no}, not the policy asked for.")

    def claim_dates(self) -> tuple[date, ...]:
        """Incident dates of the signed-in policy's existing claims."""
        response = self._client.get("/api/customer/claims")
        if response.status_code != httpx.codes.OK:
            raise ApiError(f"Listing claims returned {response.status_code}: {_detail(response)}")
        try:
            rows: list[Any] = response.json()
            return tuple(_ClaimSummary.model_validate(row).incident_date for row in rows)
        except (ValidationError, json.JSONDecodeError, TypeError) as error:
            raise ApiError(f"Unexpected claims list: {error}") from error

    def file_claim(self, payload: dict[str, Any], photo: bytes, photo_name: str) -> FiledClaim:
        """File a claim for the signed-in policy with one damage photo."""
        response = self._client.post(
            "/api/customer/claims",
            data={"claim": json.dumps(payload)},
            files=[("files", (photo_name, photo, "image/png"))],
        )
        return _parse(FiledClaim, response, HTTP_CREATED)

    def ops_decisions(self, email: str, password: str) -> dict[str, OpsRow]:
        """Sign in as staff and read the engine's decision for every claim in the queue."""
        self._client.cookies.clear()
        response = self._client.post(
            "/api/staff/session", json={"email": email, "password": password}
        )
        if response.status_code != httpx.codes.OK:
            raise ApiError(f"Staff sign-in returned {response.status_code}: {_detail(response)}")
        queue = _parse(_OpsQueue, self._client.get("/api/ops/claims"), httpx.codes.OK)
        return {row.claim_id: row for row in queue.claims}
