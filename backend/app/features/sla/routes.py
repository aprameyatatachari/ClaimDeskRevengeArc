"""POST /api/admin/run-sla (Part C)."""

from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.features.sla.service import run_sla_job
from app.shared.clock import now_ist
from app.shared.dependencies import Connection, require_demo_mode

router = APIRouter(prefix="/api/admin", tags=["admin"])


class RunSlaIn(BaseModel):
    now: datetime | None = None


class SlaActionOut(BaseModel):
    claim_id: str
    action: str
    reason: str


class RunSlaOut(BaseModel):
    now: str
    actions: list[SlaActionOut]


@router.post("/run-sla", dependencies=[Depends(require_demo_mode)])
def run_sla(connection: Connection, body: RunSlaIn | None = None) -> RunSlaOut:
    """Run reminders, auto-close and breach alerts as of ``now`` (default: current IST)."""
    now = (body.now.replace(tzinfo=None) if body and body.now else None) or now_ist()
    actions = run_sla_job(connection, now)
    return RunSlaOut(
        now=now.isoformat(timespec="seconds"),
        actions=[
            SlaActionOut(claim_id=a.claim_id, action=a.action.value, reason=a.reason)
            for a in actions
        ],
    )
