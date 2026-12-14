"""Indian rupee formatting for engine explanations."""

from __future__ import annotations


def format_inr(amount: int) -> str:
    """Format whole rupees with Indian digit grouping, e.g. 125000 -> '₹1,25,000'."""
    sign = "-" if amount < 0 else ""
    digits = str(abs(amount))
    if len(digits) <= 3:
        return f"{sign}₹{digits}"
    head, tail = digits[:-3], digits[-3:]
    groups: list[str] = []
    while len(head) > 2:
        groups.insert(0, head[-2:])
        head = head[:-2]
    if head:
        groups.insert(0, head)
    return f"{sign}₹{','.join(groups)},{tail}"
