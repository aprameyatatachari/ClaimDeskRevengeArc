"""GET /api/customer/claims/{claim_id}/pdf."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Response

from app.features.claim_pdf.document import build_claim_pdf
from app.features.claims import customer_service, views
from app.features.customer_session.session import current_policy_no
from app.features.reference.repository import get_policy
from app.shared.clock import now_ist
from app.shared.dependencies import Connection
from app.shared.errors import NotFoundError

router = APIRouter(prefix="/api/customer", tags=["customer"])


@router.get("/claims/{claim_id}/pdf", response_class=Response)
def download_claim_pdf(
    claim_id: str, policy_no: Annotated[str, Depends(current_policy_no)], connection: Connection
) -> Response:
    """The claim as a PDF download, holding only what the customer may see."""
    record = customer_service.get_customer_claim(connection, policy_no, claim_id)
    policy = get_policy(connection, policy_no)
    if policy is None:
        raise NotFoundError("Policy not found.")
    claim = views.customer_claim_detail(connection, record)
    content = build_claim_pdf(claim, views.policy_view(policy), now_ist())
    return Response(
        content,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="ClaimDesk-{record.claim_id}.pdf"',
            "Cache-Control": "private, no-store",
        },
    )
