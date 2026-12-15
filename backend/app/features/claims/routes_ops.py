"""Ops app endpoints: the queue, claim detail, actions and the outbox."""

from __future__ import annotations

from typing import Annotated, Any, Literal, get_args

from fastapi import APIRouter, Depends, Query, Response

from app.features.auth.staff_session import Staff, current_staff
from app.features.claims import activity, garage_quote, ops_service, repository, views
from app.features.claims.schemas import GarageQuoteIn, OpsUpdateIn
from app.features.claims.views import ops_queue_row
from app.features.engine import REVIEW_STATUSES, TERMINAL_STATUSES, ClaimStatus
from app.features.reference.repository import list_garages, list_policies
from app.shared.clock import now_ist, to_iso
from app.shared.database import transaction
from app.shared.dependencies import Connection
from app.shared.errors import NotFoundError

router = APIRouter(prefix="/api/ops", tags=["ops"], dependencies=[Depends(current_staff)])

View = Literal[
    "needs_action",
    "sla_risk",
    "docs_pending",
    "garage_quote",
    "senior_review",
    "decision_needed",
    "closed",
    "all",
]
SortKey = Literal["reported_at", "status_updated_at", "estimated_payable_inr", "incident_date"]
HUMAN_STATUSES = REVIEW_STATUSES | {ClaimStatus.REJECT_RECOMMENDED}


def _in_view(row: dict[str, Any], view: View) -> bool:
    status = ClaimStatus(row["status"])
    checks: dict[str, bool] = {
        "needs_action": status in HUMAN_STATUSES,
        "sla_risk": row["sla"]["state"] in ("due_soon", "breached"),
        "docs_pending": status == ClaimStatus.DOCS_PENDING,
        "garage_quote": status == ClaimStatus.AWAITING_GARAGE_QUOTE,
        "senior_review": status == ClaimStatus.SENIOR_REVIEW,
        "decision_needed": status == ClaimStatus.CUSTOMER_CONFIRMATION_PENDING,
        "closed": status in TERMINAL_STATUSES,
        "all": True,
    }
    return checks[view]


def _matches_search(row: dict[str, Any], query: str) -> bool:
    haystack = " ".join(
        str(row[key] or "")
        for key in (
            "claim_id",
            "policy_no",
            "reg_no",
            "holder_first_name",
            "make_model",
            "description",
            "city",
        )
    ).lower()
    compact = haystack.replace("-", "").replace(" ", "")
    needle = query.lower().strip()
    return needle in haystack or needle.replace("-", "").replace(" ", "") in compact


def _queue_rows(connection: Connection) -> list[dict[str, Any]]:
    now = now_ist()
    policies = {policy.terms.policy_no: policy for policy in list_policies(connection)}
    garages = {garage.garage_id: garage for garage in list_garages(connection)}
    return [
        ops_queue_row(
            record,
            policies[record.policy_no],
            garages.get(record.garage_id) if record.garage_id else None,
            now,
        )
        for record in repository.list_claims(connection)
    ]


@router.get("/claims")
def list_queue(
    connection: Connection,
    view: View = "all",
    q: str | None = None,
    status: Annotated[list[ClaimStatus] | None, Query()] = None,
    claim_type: Annotated[list[str] | None, Query()] = None,
    flag: Annotated[list[str] | None, Query()] = None,
    network: bool | None = None,
    sort: SortKey = "reported_at",
    order: Literal["asc", "desc"] = "asc",
) -> dict[str, Any]:
    """The claims queue with view counts. Oldest first by default (first in, first out)."""
    rows = _queue_rows(connection)
    counts = {name: sum(1 for row in rows if _in_view(row, name)) for name in get_args(View)}
    selected = [row for row in rows if _in_view(row, view)]
    if q:
        selected = [row for row in selected if _matches_search(row, q)]
    if status:
        wanted = {value.value for value in status}
        selected = [row for row in selected if row["status"] in wanted]
    if claim_type:
        selected = [row for row in selected if row["claim_type"] in claim_type]
    if flag:
        selected = [row for row in selected if set(flag) & set(row["flags"])]
    if network is not None:
        selected = [row for row in selected if (row["garage"] or {}).get("network") is network]
    selected.sort(key=lambda row: (row[sort] is None, row[sort] or 0), reverse=order == "desc")
    return {
        "claims": selected,
        "counts": counts,
        "total": len(rows),
        "generated_at": to_iso(now_ist()),
    }


@router.get("/claims/{claim_id}")
def read_claim(claim_id: str, connection: Connection, staff: Staff) -> dict[str, Any]:
    """The full claim, with the moves the signed-in role may make."""
    record = repository.get_claim(connection, claim_id)
    if record is None:
        raise NotFoundError(f"Claim {claim_id} was not found.")
    return views.ops_claim_detail(connection, record, now_ist(), staff.role)


@router.patch("/claims/{claim_id}")
def update_claim(
    claim_id: str, body: OpsUpdateIn, connection: Connection, staff: Staff
) -> dict[str, Any]:
    """Change status, approve, reject, request documents, message the customer or add a note.

    Approving, rejecting, settling and amounts need senior ops; escalating needs a tag.
    """
    with transaction(connection):
        ops_service.apply_ops_update(
            connection, claim_id, body, ops_service.OpsContext(staff, now_ist())
        )
    return read_claim(claim_id, connection, staff)


@router.post("/claims/{claim_id}/garage-quote")
def add_garage_quote(
    claim_id: str, body: GarageQuoteIn, connection: Connection, staff: Staff
) -> dict[str, Any]:
    """Enter the partner garage's quotation for a cashless claim; triage runs again.

    Senior ops and admins only.
    """
    lines = tuple(line.to_engine() for line in body.estimate)
    with transaction(connection):
        garage_quote.add_garage_quote(connection, claim_id, lines, staff, now_ist())
    return read_claim(claim_id, connection, staff)


@router.get("/claims/{claim_id}/photos/{photo_id}")
def read_photo(claim_id: str, photo_id: int, connection: Connection) -> Response:
    photo = activity.read_photo(connection, claim_id, photo_id)
    if photo is None:
        raise NotFoundError("Photo not found.")
    media_type, content = photo
    return Response(
        content, media_type=media_type, headers={"Cache-Control": "private, max-age=3600"}
    )


@router.get("/notifications")
def list_outbox(
    connection: Connection, limit: Annotated[int, Query(ge=1, le=500)] = 100
) -> list[dict[str, Any]]:
    """The latest messages in the outbox, across all claims."""
    return [
        {
            "notification_id": note.notification_id,
            "claim_id": note.claim_id,
            "at": to_iso(note.at),
            "recipient": note.recipient,
            "template": note.template,
            "message": note.message,
        }
        for note in activity.list_notifications(connection, limit=limit)
    ]
