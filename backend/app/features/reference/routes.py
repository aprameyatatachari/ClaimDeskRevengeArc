"""Reference data both apps need: garages and the rule vocabulary."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter

from app.features.claims.messages import DOCUMENT_NAMES
from app.features.engine import PART_TYPES, REQUIRED_DOCUMENTS, ClaimStatus
from app.features.reference.repository import list_active_garages
from app.shared.dependencies import Connection

router = APIRouter(prefix="/api", tags=["reference"])


@router.get("/garages")
def get_garages(connection: Connection) -> list[dict[str, Any]]:
    """Every garage open for new claims, grouped by city, with its cashless network status."""
    return [
        {"garage_id": g.garage_id, "name": g.name, "city": g.city, "network": g.network}
        for g in list_active_garages(connection)
    ]


@router.get("/meta")
def get_meta() -> dict[str, Any]:
    """Claim types, required documents, part types and statuses, for forms and filters."""
    return {
        "claim_types": [claim_type.value for claim_type in REQUIRED_DOCUMENTS],
        "required_documents": {
            claim_type.value: list(docs) for claim_type, docs in REQUIRED_DOCUMENTS.items()
        },
        "document_names": DOCUMENT_NAMES,
        "part_types": sorted(PART_TYPES),
        "statuses": [status.value for status in ClaimStatus],
    }
