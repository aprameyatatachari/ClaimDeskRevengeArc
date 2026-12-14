"""Current time in IST. Every timestamp in ClaimDesk is naive IST (Part C)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30), name="IST")


def now_ist() -> datetime:
    """Return the current IST time without a timezone, to the second."""
    return datetime.now(IST).replace(tzinfo=None, microsecond=0)


def to_iso(moment: datetime | None) -> str | None:
    """Serialise a naive IST timestamp the way the API contract expects."""
    return moment.isoformat(timespec="seconds") if moment else None


def from_iso(text: str | None) -> datetime | None:
    """Parse a stored timestamp, or return None."""
    return datetime.fromisoformat(text) if text else None
