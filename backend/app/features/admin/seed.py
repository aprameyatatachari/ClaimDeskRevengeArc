"""Load the seed data and reset the database to it."""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Any

from pydantic import ValidationError

from app.features.auth.seed import load_demo_users
from app.features.claims import messages, repository
from app.features.claims.activity import EventInput, record_event
from app.features.claims.schemas import SeedClaimIn
from app.features.claims.triage_service import DECIDED_STATUSES, serialise_assessment
from app.features.engine import ClaimInput, ClaimStatus, Garage, PriorClaim, assess_claim
from app.features.reference.repository import get_policy, normalize_registration
from app.shared.database import DATA_TABLES, transaction

SEED_ACTOR = "seed"
SETTLED_OR_DECIDED = DECIDED_STATUSES | {ClaimStatus.SETTLED}


class SeedDataError(RuntimeError):
    """The seed files are missing or malformed. Nothing was imported."""


def _read_json(path: Path) -> dict[str, Any]:
    try:
        content: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise SeedDataError(f"Can't read seed file {path}: {error}") from error
    return content


def _insert_reference_data(connection: sqlite3.Connection, data_dir: Path) -> None:
    for policy in _read_json(data_dir / "policies.json")["policies"]:
        vehicle = policy["vehicle"]
        connection.execute(
            "INSERT INTO policies VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                policy["policy_no"],
                policy["holder_first_name"],
                policy["city"],
                vehicle["make_model"],
                vehicle["reg_no"],
                normalize_registration(vehicle["reg_no"]),
                vehicle["first_registration_date"],
                policy["idv_inr"],
                policy["start_date"],
                policy["end_date"],
                int(policy["zero_dep_addon"]),
                policy["ncb_percent"],
                policy["base_od_premium_inr"],
            ),
        )
    for garage in _read_json(data_dir / "garages.json")["garages"]:
        connection.execute(
            "INSERT INTO garages (garage_id, name, city, network) VALUES (?, ?, ?, ?)",
            (garage["garage_id"], garage["name"], garage["city"], int(garage["network"])),
        )


def _parse_seed_claims(data_dir: Path) -> list[SeedClaimIn]:
    try:
        return [
            SeedClaimIn.model_validate(raw)
            for raw in _read_json(data_dir / "seed_claims.json")["claims"]
        ]
    except (ValidationError, KeyError) as error:
        raise SeedDataError(f"seed_claims.json is malformed: {error}") from error


def _insert_seed_claim(
    connection: sqlite3.Connection, seed: SeedClaimIn, all_seeds: list[SeedClaimIn]
) -> None:
    policy = get_policy(connection, seed.policy_no)
    if policy is None:
        raise SeedDataError(f"{seed.claim_id} refers to unknown policy {seed.policy_no}")
    garage_row = connection.execute(
        "SELECT network FROM garages WHERE garage_id = ?", (seed.garage_id,)
    ).fetchone()
    garage = (
        Garage(seed.garage_id, bool(garage_row["network"]))
        if garage_row and seed.garage_id
        else None
    )
    estimate = tuple(line.to_engine() for line in seed.estimate)
    claim = ClaimInput(
        claim_id=seed.claim_id,
        claim_type=seed.claim_type,
        incident_date=seed.incident_date,
        reported_at=seed.reported_at,
        declarations=seed.declarations.to_engine(),
        documents_submitted=frozenset(seed.documents_submitted),
        estimate=estimate,
    )
    prior = [
        PriorClaim(other.claim_id, other.incident_date, other.status)
        for other in all_seeds
        if other.policy_no == seed.policy_no
    ]
    # The engine's view is kept for reference; the seeded status is the truth.
    assessment = assess_claim(claim, policy.terms, garage, prior)
    decision = serialise_assessment(assessment) | {"origin": SEED_ACTOR}
    repository.insert_claim(
        connection,
        {
            "claim_id": seed.claim_id,
            "policy_no": seed.policy_no,
            "claim_type": seed.claim_type.value,
            "incident_date": seed.incident_date,
            "reported_at": seed.reported_at,
            "garage_id": seed.garage_id,
            "description": seed.description,
            "driver_had_valid_licence": seed.declarations.driver_had_valid_licence,
            "alcohol_involved": seed.declarations.alcohol_involved,
            "commercial_use": seed.declarations.commercial_use,
            "cause": seed.declarations.cause,
            "status": seed.status.value,
            "status_updated_at": seed.status_updated_at,
            "reminders_sent": seed.reminders_sent,
            "last_reminder_at": seed.last_reminder_at,
            "breach_alerted": False,
            "approved_amount_inr": seed.approved_amount_inr,
            "estimated_payable_inr": assessment.estimated_payable_inr,
            "ncb_at_stake_inr": assessment.ncb_at_stake_inr,
            "flags": list(assessment.flags),
            "missing_documents": list(assessment.missing_documents)
            if seed.status == ClaimStatus.DOCS_PENDING
            else [],
            "docs_requested_by": "engine" if seed.status == ClaimStatus.DOCS_PENDING else None,
            "decision": decision,
            "source": SEED_ACTOR,
            "created_at": seed.reported_at,
            "first_decided_at": seed.status_updated_at
            if seed.status in SETTLED_OR_DECIDED
            else None,
        },
    )
    repository.add_documents(connection, seed.claim_id, set(seed.documents_submitted))
    repository.replace_estimate(connection, seed.claim_id, estimate)
    _record_seed_history(connection, seed)


def _record_seed_history(connection: sqlite3.Connection, seed: SeedClaimIn) -> None:
    record_event(
        connection,
        seed.claim_id,
        seed.reported_at,
        EventInput(actor="customer", event_type="FILED", public_message="You filed this claim."),
    )
    record_event(
        connection,
        seed.claim_id,
        seed.status_updated_at,
        EventInput(
            actor=SEED_ACTOR,
            event_type="IMPORTED",
            to_status=seed.status,
            public_message=messages.timeline_message(seed.status),
            internal_note="Imported from seed_claims.json with this status.",
        ),
    )
    if seed.reminders_sent and seed.last_reminder_at:
        record_event(
            connection,
            seed.claim_id,
            seed.last_reminder_at,
            EventInput(
                actor=SEED_ACTOR,
                event_type="REMINDER_SENT",
                public_message=f"We sent reminder {seed.reminders_sent} of 3 for your documents.",
            ),
        )


def load_seed(connection: sqlite3.Connection, data_dir: Path) -> int:
    """Insert policies, garages and seed claims. Returns the number of claims.

    Call inside a transaction on an empty database.

    Raises:
        SeedDataError: a seed file is missing or malformed.
    """
    seeds = _parse_seed_claims(data_dir)
    _insert_reference_data(connection, data_dir)
    for seed in seeds:
        _insert_seed_claim(connection, seed, seeds)
    return len(seeds)


def reset_to_seed(connection: sqlite3.Connection, data_dir: Path) -> int:
    """Delete everything and reload the seed and demo accounts, atomically.

    Returns the number of claims. Reset exists only in demo mode, so the demo accounts
    always come back with it.
    """
    with transaction(connection):
        for table in DATA_TABLES:
            connection.execute(f"DELETE FROM {table}")
        connection.execute(
            "DELETE FROM sqlite_sequence WHERE name IN ('claim_photos', 'claim_events', "
            "'notifications')"
        )
        claims = load_seed(connection, data_dir)
        load_demo_users(connection, data_dir)
        return claims
