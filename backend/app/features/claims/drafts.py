"""Turn validated request bodies into claim drafts for the triage service."""

from __future__ import annotations

from datetime import datetime

from app.features.claims.schemas import ClaimDetailsIn, ClaimIn
from app.features.claims.triage_service import ClaimDraft


def build_draft(
    body: ClaimDetailsIn,
    *,
    policy_no: str,
    reg_no: str | None = None,
    claim_id: str | None = None,
    reported_at: datetime | None = None,
    ncb_acknowledged: bool = False,
) -> ClaimDraft:
    """A draft from any filing body. ``reported_at`` None means 'when it is filed'.

    ``ncb_acknowledged`` means the customer already accepted losing the no-claim bonus.
    """
    return ClaimDraft(
        claim_id=claim_id,
        policy_no=policy_no,
        reg_no=reg_no,
        claim_type=body.claim_type,
        incident_date=body.incident_date,
        reported_at=reported_at,
        garage_id=body.garage_id,
        description=body.description.strip(),
        declarations=body.declarations.to_engine(),
        documents=frozenset(body.documents_submitted),
        estimate=tuple(line.to_engine() for line in body.estimate),
        ncb_acknowledged=ncb_acknowledged,
    )


def draft_from_contract(body: ClaimIn) -> ClaimDraft:
    """A claim posted to the Part C endpoint, shaped like the practice data."""
    return build_draft(
        body,
        policy_no=body.policy_no,
        reg_no=body.reg_no,
        claim_id=body.claim_id,
        reported_at=body.reported_at,
    )
