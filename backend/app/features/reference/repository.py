"""Read access to policies and garages."""

from __future__ import annotations

import re
import sqlite3
from dataclasses import dataclass
from datetime import date

from app.features.engine import Garage, Policy

NON_ALPHANUMERIC = re.compile(r"[^A-Z0-9]")


def normalize_registration(reg_no: str) -> str:
    """Compare registrations without spaces, dashes or case: 'ka 01 ab-1234' == 'KA-01-AB-1234'."""
    return NON_ALPHANUMERIC.sub("", reg_no.upper())


@dataclass(frozen=True)
class PolicyRecord:
    """A policy with the display fields the engine does not need."""

    terms: Policy
    holder_first_name: str
    city: str
    make_model: str


@dataclass(frozen=True)
class GarageRecord:
    garage_id: str
    name: str
    city: str
    network: bool

    def to_engine(self) -> Garage:
        return Garage(garage_id=self.garage_id, network=self.network)


def _policy_from_row(row: sqlite3.Row) -> PolicyRecord:
    return PolicyRecord(
        terms=Policy(
            policy_no=row["policy_no"],
            reg_no=row["reg_no"],
            first_registration_date=date.fromisoformat(row["first_registration_date"]),
            idv_inr=row["idv_inr"],
            start_date=date.fromisoformat(row["start_date"]),
            end_date=date.fromisoformat(row["end_date"]),
            zero_dep_addon=bool(row["zero_dep_addon"]),
            ncb_percent=row["ncb_percent"],
            base_od_premium_inr=row["base_od_premium_inr"],
        ),
        holder_first_name=row["holder_first_name"],
        city=row["city"],
        make_model=row["make_model"],
    )


def _garage_from_row(row: sqlite3.Row) -> GarageRecord:
    return GarageRecord(
        garage_id=row["garage_id"], name=row["name"], city=row["city"], network=bool(row["network"])
    )


def get_policy(connection: sqlite3.Connection, policy_no: str) -> PolicyRecord | None:
    row = connection.execute(
        "SELECT * FROM policies WHERE policy_no = ?", (policy_no.strip().upper(),)
    ).fetchone()
    return _policy_from_row(row) if row else None


def find_policy(connection: sqlite3.Connection, policy_no: str, reg_no: str) -> PolicyRecord | None:
    """Find a policy only when both the number and the registration match."""
    row = connection.execute(
        "SELECT * FROM policies WHERE policy_no = ? AND reg_no_normalized = ?",
        (policy_no.strip().upper(), normalize_registration(reg_no)),
    ).fetchone()
    return _policy_from_row(row) if row else None


def list_policies(connection: sqlite3.Connection) -> list[PolicyRecord]:
    rows = connection.execute("SELECT * FROM policies ORDER BY policy_no").fetchall()
    return [_policy_from_row(row) for row in rows]


def get_garage(connection: sqlite3.Connection, garage_id: str) -> GarageRecord | None:
    row = connection.execute(
        "SELECT * FROM garages WHERE garage_id = ?", (garage_id.strip().upper(),)
    ).fetchone()
    return _garage_from_row(row) if row else None


def list_garages(connection: sqlite3.Connection) -> list[GarageRecord]:
    rows = connection.execute("SELECT * FROM garages ORDER BY city, name").fetchall()
    return [_garage_from_row(row) for row in rows]
