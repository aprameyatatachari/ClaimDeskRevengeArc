"""Synthetic repair estimates and descriptions for dummy claims.

Two kinds of estimate: "exact" ones use only glass and labour lines, which never
depreciate, so the payout is exactly the gross minus the ₹1,000 deductible and the
seeder can aim at the fast-track, NCB and high-value thresholds. "Mixed" ones look
like a real workshop estimate and are used where the exact payout doesn't matter.
"""

from __future__ import annotations

import random
from typing import Any

DEDUCTIBLE_INR = 1_000
AMOUNT_STEP_INR = 50
MIN_LINE_INR = 100

EXACT_LINES: dict[str, tuple[str, str]] = {
    "accident": ("Headlamp lens", "Denting and panel labour"),
    "flood": ("Door window glass", "Engine flush and interior cleaning"),
    "glass": ("Windscreen", "Windscreen fitting labour"),
}

MIXED_LINES: dict[str, tuple[tuple[str, str], ...]] = {
    "accident": (
        ("Front bumper", "plastic"),
        ("Bonnet", "metal"),
        ("Left fender", "metal"),
        ("Headlamp assembly", "glass"),
        ("Paint and polish", "paint"),
        ("Denting labour", "labour"),
    ),
    "flood": (
        ("Floor carpet set", "rubber"),
        ("Seat upholstery", "plastic"),
        ("Wiring harness", "rubber"),
        ("Engine flush", "labour"),
        ("Interior cleaning", "labour"),
    ),
    "glass": (
        ("Windscreen", "glass"),
        ("Rubber beading", "rubber"),
        ("Fitting labour", "labour"),
    ),
}

DESCRIPTIONS: dict[str, tuple[str, ...]] = {
    "accident": (
        "Rear-ended at a signal on the ring road.",
        "Scraped a pillar while parking in a mall basement.",
        "A delivery van cut in and clipped the front left side.",
        "Skidded on a wet flyover and hit the divider.",
    ),
    "theft": (
        "Parked outside the apartment overnight; gone in the morning.",
        "Stolen from the office parking lot during the day.",
    ),
    "flood": (
        "Water entered the cabin during heavy rain in the underpass.",
        "Basement parking flooded after a cloudburst.",
    ),
    "glass": (
        "A stone from a truck cracked the windscreen on the highway.",
        "Windscreen chipped by gravel on a construction stretch.",
    ),
}

CAUSES: dict[str, str] = {
    "accident": "collision",
    "theft": "theft",
    "flood": "flood",
    "glass": "stone_chip",
}


def pick_amount(rng: random.Random, low: int, high: int) -> int | None:
    """A random multiple of ₹50 in [low, high], or None when the range holds none."""
    first = -(-low // AMOUNT_STEP_INR)
    last = high // AMOUNT_STEP_INR
    if first > last or last <= 0:
        return None
    return rng.randint(max(first, 1), last) * AMOUNT_STEP_INR


def exact_estimate(rng: random.Random, claim_type: str, payout_inr: int) -> list[dict[str, Any]]:
    """Two non-depreciating lines whose payout is exactly ``payout_inr``."""
    gross = payout_inr + DEDUCTIBLE_INR
    part_item, labour_item = EXACT_LINES[claim_type]
    part = max(MIN_LINE_INR, round(gross * rng.uniform(0.4, 0.7)))
    part = min(part, gross - MIN_LINE_INR)
    return [
        {"item": part_item, "part_type": "glass", "amount_inr": part},
        {"item": labour_item, "part_type": "labour", "amount_inr": gross - part},
    ]


def mixed_estimate(rng: random.Random, claim_type: str, budget_inr: int) -> list[dict[str, Any]]:
    """Two to four realistic lines whose gross stays within ``budget_inr``."""
    catalogue = MIXED_LINES[claim_type]
    count = rng.randint(min(2, len(catalogue)), min(4, len(catalogue)))
    chosen = rng.sample(catalogue, count)
    target = max(MIN_LINE_INR * count, round(budget_inr * rng.uniform(0.3, 0.9)))
    weights = [rng.uniform(1, 3) for _ in chosen]
    total_weight = sum(weights)
    return [
        {
            "item": item,
            "part_type": part_type,
            "amount_inr": max(MIN_LINE_INR, round(target * weight / total_weight)),
        }
        for (item, part_type), weight in zip(chosen, weights, strict=True)
    ]


def gross_of(estimate: list[dict[str, Any]]) -> int:
    return sum(int(line["amount_inr"]) for line in estimate)
