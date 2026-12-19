"""Ops analytics: load, automation, SLA health, speed, money and why claims land where they do."""

from __future__ import annotations

import sqlite3
from collections import Counter
from datetime import datetime, timedelta
from statistics import mean, median
from typing import Any

from app.features.claims.activity import list_all_events, list_notifications
from app.features.claims.ratings import summarise_ratings
from app.features.claims.repository import ClaimRecord, list_claims
from app.features.engine import (
    APPROVED_STATUSES,
    REVIEW_STATUSES,
    TERMINAL_STATUSES,
    ClaimStatus,
    Template,
)
from app.features.reference.repository import list_garages

AUTOMATED_OUTCOMES = frozenset(
    {
        ClaimStatus.FAST_TRACK_APPROVED.value,
        ClaimStatus.DOCS_PENDING.value,
        ClaimStatus.CUSTOMER_CONFIRMATION_PENDING.value,
    }
)
FIRST_DECISION_EVENTS = frozenset({"TRIAGED", "IMPORTED"})
INTAKE_DAYS = 30
HOURS_PER_DAY = 24
AGING_BUCKETS = (
    ("under_24h", 0, 24),
    ("24_to_48h", 24, 48),
    ("48h_to_7d", 48, 7 * 24),
    ("over_7d", 7 * 24, None),
)


def _share(part: int, whole: int) -> float:
    return round(part / whole, 4) if whole else 0.0


def _first_statuses(connection: sqlite3.Connection) -> dict[str, str]:
    """The status each claim got from its first triage (or the seed import)."""
    first: dict[str, str] = {}
    for event in list_all_events(connection):
        if event.event_type in FIRST_DECISION_EVENTS and event.to_status:
            first.setdefault(event.claim_id, event.to_status)
    return first


def _hours(start: datetime, end: datetime) -> float:
    return (end - start).total_seconds() / 3600


def _aging(open_claims: list[ClaimRecord], now: datetime) -> dict[str, int]:
    buckets = dict.fromkeys((name for name, _, _ in AGING_BUCKETS), 0)
    for record in open_claims:
        hours = _hours(record.status_updated_at, now)
        for name, low, high in AGING_BUCKETS:
            if hours >= low and (high is None or hours < high):
                buckets[name] += 1
                break
    return buckets


def _cycle_time(records: list[ClaimRecord]) -> dict[str, Any]:
    days = [
        _hours(record.reported_at, record.first_decided_at) / HOURS_PER_DAY
        for record in records
        if record.first_decided_at is not None
    ]
    if not days:
        return {"decided_claims": 0, "average_days": None, "median_days": None}
    return {
        "decided_claims": len(days),
        "average_days": round(mean(days), 2),
        "median_days": round(median(days), 2),
    }


def _automation(records: list[ClaimRecord], first: dict[str, str]) -> dict[str, Any]:
    triaged = [record for record in records if record.claim_id in first]
    automated = [r for r in triaged if first[r.claim_id] in AUTOMATED_OUTCOMES]
    fast_tracked = [
        r for r in triaged if first[r.claim_id] == ClaimStatus.FAST_TRACK_APPROVED.value
    ]
    payouts = [r.approved_amount_inr or r.estimated_payable_inr for r in fast_tracked]
    return {
        "triaged_claims": len(triaged),
        "straight_through_rate": _share(len(automated), len(triaged)),
        "fast_track_rate": _share(len(fast_tracked), len(triaged)),
        "fast_track_count": len(fast_tracked),
        "average_fast_track_payout_inr": round(mean(payouts)) if payouts else 0,
    }


def _sla(
    open_claims: list[ClaimRecord], now: datetime, outbox_counts: Counter[str]
) -> dict[str, Any]:
    in_review = [r for r in open_claims if r.status in REVIEW_STATUSES]
    breached = [r for r in in_review if now - r.status_updated_at > timedelta(hours=48)]
    return {
        "in_review": len(in_review),
        "breached_now": len(breached),
        "breached_claim_ids": sorted(r.claim_id for r in breached),
        "breach_alerts_sent": outbox_counts[Template.SLA_BREACH.value],
        "aging": _aging(open_claims, now),
    }


def _money(records: list[ClaimRecord], open_claims: list[ClaimRecord]) -> dict[str, int]:
    approved = [r for r in records if r.status in APPROVED_STATUSES]
    return {
        "open_estimated_exposure_inr": sum(r.estimated_payable_inr for r in open_claims),
        "approved_total_inr": sum(r.approved_amount_inr or 0 for r in approved),
        "settled_total_inr": sum(
            r.approved_amount_inr or 0 for r in records if r.status == ClaimStatus.SETTLED
        ),
        "estimated_for_approved_inr": sum(r.estimated_payable_inr for r in approved),
    }


def _garages(connection: sqlite3.Connection, records: list[ClaimRecord]) -> dict[str, Any]:
    garages = {garage.garage_id: garage for garage in list_garages(connection)}
    counts = Counter(record.garage_id for record in records if record.garage_id)
    rows = [
        {
            "garage_id": garage_id,
            "name": garages[garage_id].name,
            "city": garages[garage_id].city,
            "network": garages[garage_id].network,
            "claims": count,
        }
        for garage_id, count in counts.most_common()
        if garage_id in garages
    ]
    network_claims = sum(
        count
        for garage_id, count in counts.items()
        if garage_id in garages and garages[garage_id].network
    )
    return {"by_garage": rows, "network_share": _share(network_claims, sum(counts.values()))}


def _intake(records: list[ClaimRecord], now: datetime) -> list[dict[str, Any]]:
    start = (now - timedelta(days=INTAKE_DAYS - 1)).date()
    per_day = Counter(record.reported_at.date() for record in records)
    return [
        {
            "date": (start + timedelta(days=offset)).isoformat(),
            "claims": per_day[start + timedelta(days=offset)],
        }
        for offset in range(INTAKE_DAYS)
    ]


def _ncb_outcomes(records: list[ClaimRecord]) -> dict[str, int]:
    advised = [r for r in records if "NCB_ADVISORY" in r.flags]
    return {
        "advised": len(advised),
        "proceeded": sum(1 for r in advised if r.ncb_choice == "proceed"),
        "withdrawn": sum(1 for r in advised if r.ncb_choice == "withdraw"),
        "waiting": sum(1 for r in advised if r.status == ClaimStatus.CUSTOMER_CONFIRMATION_PENDING),
    }


def build_analytics(connection: sqlite3.Connection, now: datetime) -> dict[str, Any]:
    """Every metric on the ops analytics page, computed as of ``now``."""
    records = list_claims(connection)
    open_claims = [r for r in records if r.status not in TERMINAL_STATUSES]
    outbox_counts = Counter(n.template for n in list_notifications(connection, limit=100_000))
    return {
        "generated_at": now.isoformat(timespec="seconds"),
        "load": {
            "total_claims": len(records),
            "open_claims": len(open_claims),
            "filed_today": sum(1 for r in records if r.reported_at.date() == now.date()),
            "filed_last_7_days": sum(
                1 for r in records if now - r.reported_at <= timedelta(days=7)
            ),
            "by_status": dict(Counter(r.status.value for r in records)),
            "by_type": dict(Counter(r.claim_type.value for r in records)),
        },
        "automation": _automation(records, _first_statuses(connection)),
        "sla": _sla(open_claims, now, outbox_counts),
        "cycle_time": _cycle_time(records),
        "money": _money(records, open_claims),
        "rules": dict(Counter(str(r.decision.get("matched_rule", "n/a")) for r in records)),
        "flags": dict(Counter(flag for r in records for flag in r.flags)),
        "garages": _garages(connection, records),
        "intake": _intake(records, now),
        "ncb_advisory": _ncb_outcomes(records),
        "satisfaction": summarise_ratings(connection, records),
        "document_chase": {
            "docs_pending": sum(1 for r in records if r.status == ClaimStatus.DOCS_PENDING),
            "reminders_sent": sum(r.reminders_sent for r in records),
            "auto_closed": sum(1 for r in records if r.status == ClaimStatus.AUTO_CLOSED),
        },
    }
