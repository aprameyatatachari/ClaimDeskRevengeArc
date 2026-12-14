"""Date arithmetic used by the policy rules."""

from __future__ import annotations

import calendar
from datetime import date


def full_months_between(start: date, end: date) -> int:
    """Count complete months from ``start`` to ``end`` (M-4, Part D1.1).

    A month is complete when ``end`` reaches the start's day of the month. When that
    day does not exist in the end month (for example the 31st in February), the
    month completes on that month's last day.

    Raises:
        ValueError: if ``end`` is before ``start``.
    """
    if end < start:
        raise ValueError(f"end date {end} is before start date {start}")
    months = (end.year - start.year) * 12 + (end.month - start.month)
    last_day_of_end_month = calendar.monthrange(end.year, end.month)[1]
    anniversary_day = min(start.day, last_day_of_end_month)
    if end.day < anniversary_day:
        months -= 1
    return months


def is_within(day: date, start: date, end: date) -> bool:
    """Return True when ``day`` falls between ``start`` and ``end``, inclusive."""
    return start <= day <= end
