"""How customers rate the way their claim was handled, once it is decided for good."""

from __future__ import annotations

import sqlite3
from collections import Counter
from dataclasses import dataclass
from datetime import datetime
from statistics import mean
from typing import Any

from app.features.claims.repository import ClaimRecord
from app.features.engine import ClaimStatus
from app.shared.clock import to_iso
from app.shared.errors import ConflictError

# Rejected customers are asked too: leaving them out would flatter the average.
RATEABLE_STATUSES = frozenset({ClaimStatus.SETTLED, ClaimStatus.REJECTED})
SCORES = range(1, 6)
LOW_SCORE = 2
LOW_RATINGS_SHOWN = 5


@dataclass(frozen=True)
class Rating:
    score: int
    comment: str
    rated_at: datetime


def can_rate(record: ClaimRecord) -> bool:
    """Whether the customer may rate this claim, or change the rating they gave."""
    return record.status in RATEABLE_STATUSES


def get_rating(connection: sqlite3.Connection, claim_id: str) -> Rating | None:
    row = connection.execute(
        "SELECT score, comment, rated_at FROM claim_ratings WHERE claim_id = ?", (claim_id,)
    ).fetchone()
    if row is None:
        return None
    return Rating(row["score"], row["comment"], datetime.fromisoformat(row["rated_at"]))


def save_rating(connection: sqlite3.Connection, record: ClaimRecord, rating: Rating) -> None:
    """Store the customer's rating, replacing an earlier one. Call inside a transaction.

    Raises:
        ConflictError: the claim isn't settled or rejected yet.
    """
    if not can_rate(record):
        raise ConflictError(f"You can rate claim {record.claim_id} once it is settled or declined.")
    connection.execute(
        "INSERT INTO claim_ratings (claim_id, score, comment, rated_at) VALUES (?, ?, ?, ?) "
        "ON CONFLICT (claim_id) DO UPDATE SET score = excluded.score, "
        "comment = excluded.comment, rated_at = excluded.rated_at",
        (record.claim_id, rating.score, rating.comment, to_iso(rating.rated_at)),
    )


def rating_view(rating: Rating | None) -> dict[str, Any] | None:
    if rating is None:
        return None
    return {
        "score": rating.score,
        "comment": rating.comment,
        "rated_at": to_iso(rating.rated_at),
    }


def summarise_ratings(connection: sqlite3.Connection, records: list[ClaimRecord]) -> dict[str, Any]:
    """The average, the spread and the latest low scores, for the analytics page."""
    rows = connection.execute(
        "SELECT claim_id, score, comment, rated_at FROM claim_ratings "
        "ORDER BY rated_at DESC, claim_id"
    ).fetchall()
    scores = [int(row["score"]) for row in rows]
    spread = Counter(scores)
    low = [row for row in rows if row["score"] <= LOW_SCORE]
    return {
        "rated_claims": len(scores),
        "rateable_claims": sum(1 for record in records if can_rate(record)),
        "average_score": round(mean(scores), 1) if scores else None,
        "by_score": {str(score): spread[score] for score in SCORES},
        "latest_low": [dict(row) for row in low[:LOW_RATINGS_SHOWN]],
    }
