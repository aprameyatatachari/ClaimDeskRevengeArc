"""POST /api/claims: the Part C filing endpoint the judges' script calls."""

from __future__ import annotations

from fastapi import APIRouter, status

from app.features.claims.drafts import draft_from_contract
from app.features.claims.schemas import ClaimIn, ContractClaimOut
from app.features.claims.triage_service import file_claim
from app.shared.clock import now_ist
from app.shared.database import transaction
from app.shared.dependencies import Connection

router = APIRouter(prefix="/api", tags=["contract"])


@router.post("/claims", status_code=status.HTTP_201_CREATED)
def create_claim(body: ClaimIn, connection: Connection) -> ContractClaimOut:
    """File one claim and triage it immediately (Level 2)."""
    with transaction(connection):
        filed = file_claim(connection, draft_from_contract(body), actor="api", now=now_ist())
    result = filed.assessment
    return ContractClaimOut(
        claim_id=filed.claim_id,
        status=result.status.value,
        flags=list(result.flags),
        estimated_payable_inr=result.estimated_payable_inr,
        missing_documents=list(result.missing_documents),
        notifications=[template.value for template in result.notifications],
        matched_rule=result.matched_rule,
        reason=result.reason,
    )
