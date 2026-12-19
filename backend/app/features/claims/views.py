"""JSON views of a claim. The customer view is built from an explicit list of public fields."""

from __future__ import annotations

import sqlite3
from datetime import datetime
from typing import Any

from app.features.auth.roles import Role
from app.features.claims import activity, progress, ratings, take_back
from app.features.claims.authority import can_decide, transitions_for
from app.features.claims.decision_eta import AWAITING_DECISION, decision_eta, review_durations
from app.features.claims.escalation import ESCALATION_LABELS, EscalationTag
from app.features.claims.ops_service import allowed_transitions
from app.features.claims.photo_date import check_photo_date
from app.features.claims.repository import ClaimRecord, list_claims
from app.features.engine import (
    APPROVED_STATUSES,
    REQUIRED_DOCUMENTS,
    TERMINAL_STATUSES,
    ClaimStatus,
    ClaimType,
    awaits_garage_quote,
)
from app.features.reference.repository import GarageRecord, PolicyRecord, get_garage, get_policy
from app.shared.clock import now_ist, to_iso

CUSTOMER_PHOTO_URL = "/api/customer/claims/{claim_id}/photos/{photo_id}"
OPS_PHOTO_URL = "/api/ops/claims/{claim_id}/photos/{photo_id}"


def garage_view(garage: GarageRecord | None) -> dict[str, Any] | None:
    if garage is None:
        return None
    return {
        "garage_id": garage.garage_id,
        "name": garage.name,
        "city": garage.city,
        "network": garage.network,
    }


def policy_view(policy: PolicyRecord) -> dict[str, Any]:
    terms = policy.terms
    return {
        "policy_no": terms.policy_no,
        "holder_first_name": policy.holder_first_name,
        "city": policy.city,
        "vehicle": {
            "make_model": policy.make_model,
            "reg_no": terms.reg_no,
            "first_registration_date": terms.first_registration_date.isoformat(),
        },
        "idv_inr": terms.idv_inr,
        "start_date": terms.start_date.isoformat(),
        "end_date": terms.end_date.isoformat(),
        "zero_dep_addon": terms.zero_dep_addon,
        "ncb_percent": terms.ncb_percent,
        "base_od_premium_inr": terms.base_od_premium_inr,
    }


def _next_action_view(action: progress.NextAction) -> dict[str, Any]:
    return {
        "owner": action.owner,
        "title": action.title,
        "detail": action.detail,
        "due_at": to_iso(action.due_at),
    }


def _documents_view(record: ClaimRecord, garage: GarageRecord | None) -> dict[str, Any]:
    required = list(REQUIRED_DOCUMENTS[record.claim_type])
    engine_garage = garage.to_engine() if garage else None
    if awaits_garage_quote(record.to_engine_input(), engine_garage):
        # The partner garage sends the estimate, so it isn't the customer's to upload.
        required.remove("REPAIR_ESTIMATE")
    return {
        "required": required,
        "submitted": sorted(record.documents),
        "missing": list(record.missing_documents),
    }


def _estimate_view(record: ClaimRecord) -> list[dict[str, Any]]:
    return [
        {"item": line.item, "part_type": line.part_type, "amount_inr": line.amount_inr}
        for line in record.estimate
    ]


def _photos_view(
    connection: sqlite3.Connection, record: ClaimRecord, url: str
) -> list[dict[str, Any]]:
    return [
        {
            "photo_id": photo.photo_id,
            "filename": photo.filename,
            "media_type": photo.media_type,
            "size_bytes": photo.size_bytes,
            "uploaded_at": to_iso(photo.uploaded_at),
            "url": url.format(claim_id=record.claim_id, photo_id=photo.photo_id),
        }
        for photo in activity.list_photos(connection, record.claim_id)
    ]


def _ops_photos_view(connection: sqlite3.Connection, record: ClaimRecord) -> list[dict[str, Any]]:
    """Photos with their date check. For ops only: the customer is never told a photo looks off."""
    photos = {photo.photo_id: photo for photo in activity.list_photos(connection, record.claim_id)}
    view = _photos_view(connection, record, OPS_PHOTO_URL)
    for entry in view:
        photo = photos[entry["photo_id"]]
        entry["taken_at"] = to_iso(photo.taken_at) if photo.taken_at else None
        entry["date_check"] = check_photo_date(
            photo.taken_at, record.incident_date, photo.uploaded_at
        ).value
    return view


def _claim_basics(record: ClaimRecord) -> dict[str, Any]:
    return {
        "claim_id": record.claim_id,
        "policy_no": record.policy_no,
        "claim_type": record.claim_type.value,
        "incident_date": record.incident_date.isoformat(),
        "reported_at": to_iso(record.reported_at),
        "description": record.description,
        "estimated_payable_inr": record.estimated_payable_inr,
        # No estimate lines yet: the payout isn't known, so don't show it as ₹0.
        "payout_pending": not record.estimate and record.claim_type != ClaimType.THEFT,
        "approved_amount_inr": record.approved_amount_inr,
        "ncb_at_stake_inr": record.ncb_at_stake_inr,
        "status_updated_at": to_iso(record.status_updated_at),
    }


def customer_claim_summary(record: ClaimRecord, garage: GarageRecord | None) -> dict[str, Any]:
    status = progress.CUSTOMER_STATUS[record.status]
    hide_money = record.status in progress.HIDDEN_PAYOUT_STATUSES
    summary = _claim_basics(record) | {
        "status": status.key,
        "status_label": status.label,
        "garage": garage_view(garage),
        "next_action": _next_action_view(progress.next_action(record, garage)),
    }
    if hide_money:
        summary.update(estimated_payable_inr=None, approved_amount_inr=None)
    return summary


def _decision_eta_view(
    connection: sqlite3.Connection, record: ClaimRecord, now: datetime
) -> dict[str, Any] | None:
    # Reading every claim's history is only worth it while a decision is awaited.
    if record.status not in AWAITING_DECISION:
        return None
    eta = decision_eta(record, review_durations(activity.list_all_events(connection)), now)
    if eta is None:
        return None
    return {
        "expected_at": to_iso(eta.expected_at),
        "latest_at": to_iso(eta.latest_at),
        "basis": eta.basis.value,
        "sample_size": eta.sample_size,
        "is_overdue": eta.is_overdue,
    }


def customer_claim_detail(connection: sqlite3.Connection, record: ClaimRecord) -> dict[str, Any]:
    """Everything the customer may see about their claim, and nothing internal."""
    garage = get_garage(connection, record.garage_id) if record.garage_id else None
    hide_money = record.status in progress.HIDDEN_PAYOUT_STATUSES
    payout = None if hide_money else record.decision.get("payout")
    now = now_ist()
    events = activity.list_events(connection, record.claim_id)
    timeline = [
        {"at": to_iso(event.at), "event_type": event.event_type, "message": event.public_message}
        for event in events
        if event.public_message
    ]
    inbox = [
        {"at": to_iso(note.at), "template": note.template, "message": note.message}
        for note in activity.list_notifications(connection, record.claim_id)
        if note.recipient == activity.CUSTOMER
    ]
    is_open = record.status not in TERMINAL_STATUSES
    return customer_claim_summary(record, garage) | {
        "documents": _documents_view(record, garage),
        "estimate": _estimate_view(record),
        "payout": payout,
        "photos": _photos_view(connection, record, CUSTOMER_PHOTO_URL),
        "timeline": timeline,
        "messages": inbox,
        "can_upload": is_open,
        "can_withdraw": is_open,
        "needs_ncb_decision": record.status == ClaimStatus.CUSTOMER_CONFIRMATION_PENDING,
        "can_rate": ratings.can_rate(record),
        "rating": ratings.rating_view(ratings.get_rating(connection, record.claim_id)),
        "decision_eta": _decision_eta_view(connection, record, now),
        # Until when the customer may take the claim back to edit it; None once they can't.
        "take_back_until": to_iso(take_back.take_back_deadline(record))
        if take_back.can_take_back(record, events, now)
        else None,
    }


def _idv_used_this_year(
    connection: sqlite3.Connection, record: ClaimRecord, policy: PolicyRecord
) -> int:
    terms = policy.terms
    return sum(
        other.approved_amount_inr or 0
        for other in list_claims(connection, record.policy_no)
        if other.claim_id != record.claim_id
        and other.status in APPROVED_STATUSES
        and terms.start_date <= other.incident_date <= terms.end_date
    )


def ops_queue_row(
    record: ClaimRecord, policy: PolicyRecord, garage: GarageRecord | None, now: datetime
) -> dict[str, Any]:
    sla = progress.sla_view(record, now)
    action = progress.next_action(record, garage)
    return _claim_basics(record) | {
        "status": record.status.value,
        "flags": list(record.flags),
        "missing_documents": list(record.missing_documents),
        "holder_first_name": policy.holder_first_name,
        "city": policy.city,
        "make_model": policy.make_model,
        "reg_no": policy.terms.reg_no,
        "garage": garage_view(garage),
        "next_action_owner": action.owner,
        "escalation_tag": record.escalation_tag,
        "escalation_label": ESCALATION_LABELS[EscalationTag(record.escalation_tag)]
        if record.escalation_tag
        else None,
        "matched_rule": record.decision.get("matched_rule"),
        "reason": record.decision.get("reason"),
        "sla": {
            "state": sla.state,
            "hours_in_status": sla.hours_in_status,
            "deadline": to_iso(sla.deadline),
        },
    }


def ops_claim_detail(
    connection: sqlite3.Connection,
    record: ClaimRecord,
    now: datetime,
    viewer_role: Role | None = None,
) -> dict[str, Any]:
    """The full claim for ops: policy, evidence, engine decision, history and outbox.

    ``viewer_role`` narrows ``allowed_transitions`` to the moves that role may make and
    sets ``can_decide``; None (the copilot's view) lists every move.
    """
    policy = get_policy(connection, record.policy_no)
    if policy is None:
        raise LookupError(f"policy {record.policy_no} missing for {record.claim_id}")
    garage = get_garage(connection, record.garage_id) if record.garage_id else None
    events = [
        {
            "event_id": event.event_id,
            "at": to_iso(event.at),
            "actor": event.actor,
            "event_type": event.event_type,
            "from_status": event.from_status,
            "to_status": event.to_status,
            "public_message": event.public_message,
            "internal_note": event.internal_note,
        }
        for event in activity.list_events(connection, record.claim_id)
    ]
    outbox = [
        {"at": to_iso(n.at), "recipient": n.recipient, "template": n.template, "message": n.message}
        for n in activity.list_notifications(connection, record.claim_id)
    ]
    return ops_queue_row(record, policy, garage, now) | {
        "policy": policy_view(policy),
        "declarations": {
            "driver_had_valid_licence": record.declarations.driver_had_valid_licence,
            "alcohol_involved": record.declarations.alcohol_involved,
            "commercial_use": record.declarations.commercial_use,
            "cause": record.declarations.cause,
        },
        "documents": _documents_view(record, garage),
        "estimate": _estimate_view(record),
        "decision": record.decision,
        "photos": _ops_photos_view(connection, record),
        "history": events,
        "notifications": outbox,
        "reminders_sent": record.reminders_sent,
        "last_reminder_at": to_iso(record.last_reminder_at),
        "ncb_choice": record.ncb_choice,
        "source": record.source,
        "idv_used_this_year_inr": _idv_used_this_year(connection, record, policy),
        "allowed_transitions": transitions_for(viewer_role, allowed_transitions(record.status))
        if viewer_role
        else allowed_transitions(record.status),
        "can_decide": can_decide(viewer_role) if viewer_role else True,
        "customer_view": customer_claim_summary(record, garage),
        "rating": ratings.rating_view(ratings.get_rating(connection, record.claim_id)),
    }
