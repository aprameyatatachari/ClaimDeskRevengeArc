"""GET /api/ops/analytics."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends

from app.features.analytics.service import build_analytics
from app.features.auth.staff_session import current_staff
from app.shared.clock import now_ist
from app.shared.dependencies import Connection

router = APIRouter(prefix="/api/ops", tags=["ops"], dependencies=[Depends(current_staff)])


@router.get("/analytics")
def get_analytics(connection: Connection, now: datetime | None = None) -> dict[str, Any]:
    """Ops metrics as of ``now`` (default: current IST time)."""
    return build_analytics(connection, now.replace(tzinfo=None) if now else now_ist())
