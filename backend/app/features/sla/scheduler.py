"""Runs the SLA job on a fixed interval while the API is up (Part D5.5)."""

from __future__ import annotations

import asyncio
import logging

from app.config.settings import Settings
from app.features.sla.service import run_sla_job
from app.shared.clock import now_ist
from app.shared.database import connect

logger = logging.getLogger(__name__)


def _run_once(settings: Settings) -> int:
    connection = connect(settings.database_path)
    try:
        return len(run_sla_job(connection, now_ist()))
    finally:
        connection.close()


async def run_sla_forever(settings: Settings) -> None:
    """Loop until cancelled. A failed run is logged and retried on the next tick."""
    while True:
        await asyncio.sleep(settings.sla_interval_seconds)
        try:
            count = await asyncio.to_thread(_run_once, settings)
            logger.info("Scheduled SLA run applied %d action(s)", count)
        except Exception:
            logger.exception("Scheduled SLA run failed; will retry next interval")
