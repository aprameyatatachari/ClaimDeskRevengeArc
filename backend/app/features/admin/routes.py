"""POST /api/admin/reset (Part C)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends

from app.features.admin.seed import reset_to_seed
from app.shared.dependencies import AppSettings, Connection, require_demo_mode

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.post("/reset", dependencies=[Depends(require_demo_mode)])
def reset(connection: Connection, settings: AppSettings) -> dict[str, Any]:
    """Put the database back to exactly the seed data. Uploads and history are removed."""
    claims = reset_to_seed(connection, settings.data_dir)
    return {"ok": True, "claims": claims}
