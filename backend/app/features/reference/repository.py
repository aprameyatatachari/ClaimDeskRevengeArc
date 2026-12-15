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
    # False once an admin removes it: kept for old claims, never offered for new ones.
    active: bool = True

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
        garage_id=row["garage_id"],
        name=row["name"],
        city=row["city"],
        network=bool(row["network"]),
        active=bool(row["active"]),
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
    """Every garage, removed ones included, for looking up the garage on a claim."""
    rows = connection.execute("SELECT * FROM garages ORDER BY city, name").fetchall()
    return [_garage_from_row(row) for row in rows]


def list_active_garages(connection: sqlite3.Connection) -> list[GarageRecord]:
    """The garages a customer may choose for a new claim."""
    return [garage for garage in list_garages(connection) if garage.active]


@dataclass(frozen=True)
class PolicyFields:
    """Everything an admin sets on a policy; the number is assigned on creation."""

    holder_first_name: str
    city: str
    make_model: str
    reg_no: str
    first_registration_date: date
    idv_inr: int
    start_date: date
    end_date: date
    zero_dep_addon: bool
    ncb_percent: int
    base_od_premium_inr: int


POLICY_PREFIX = "MP-"
GARAGE_PREFIX = "G-"


def _policy_values(fields: PolicyFields) -> tuple[object, ...]:
    return (
        fields.holder_first_name,
        fields.city,
        fields.make_model,
        fields.reg_no.strip().upper(),
        normalize_registration(fields.reg_no),
        fields.first_registration_date.isoformat(),
        fields.idv_inr,
        fields.start_date.isoformat(),
        fields.end_date.isoformat(),
        int(fields.zero_dep_addon),
        fields.ncb_percent,
        fields.base_od_premium_inr,
    )


def _next_number(connection: sqlite3.Connection, sql: str, prefix: str, width: int) -> str:
    numbers = [
        int(row[0][len(prefix) :])
        for row in connection.execute(sql).fetchall()
        if row[0].startswith(prefix) and row[0][len(prefix) :].isdigit()
    ]
    return f"{prefix}{(max(numbers, default=0) + 1):0{width}d}"


def next_policy_no(connection: sqlite3.Connection) -> str:
    """The next free policy number in the MP-1001 series."""
    return _next_number(connection, "SELECT policy_no FROM policies", POLICY_PREFIX, 4)


def next_garage_id(connection: sqlite3.Connection) -> str:
    """The next free garage id in the G-01 series."""
    return _next_number(connection, "SELECT garage_id FROM garages", GARAGE_PREFIX, 2)


def insert_policy(connection: sqlite3.Connection, policy_no: str, fields: PolicyFields) -> None:
    connection.execute(
        "INSERT INTO policies (policy_no, holder_first_name, city, make_model, reg_no, "
        "reg_no_normalized, first_registration_date, idv_inr, start_date, end_date, "
        "zero_dep_addon, ncb_percent, base_od_premium_inr) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (policy_no, *_policy_values(fields)),
    )


def update_policy(connection: sqlite3.Connection, policy_no: str, fields: PolicyFields) -> None:
    connection.execute(
        "UPDATE policies SET holder_first_name = ?, city = ?, make_model = ?, reg_no = ?, "
        "reg_no_normalized = ?, first_registration_date = ?, idv_inr = ?, start_date = ?, "
        "end_date = ?, zero_dep_addon = ?, ncb_percent = ?, base_od_premium_inr = ? "
        "WHERE policy_no = ?",
        (*_policy_values(fields), policy_no),
    )


def delete_policy(connection: sqlite3.Connection, policy_no: str) -> None:
    connection.execute("DELETE FROM policies WHERE policy_no = ?", (policy_no,))


def count_policy_claims(connection: sqlite3.Connection, policy_no: str) -> int:
    row = connection.execute(
        "SELECT COUNT(*) FROM claims WHERE policy_no = ?", (policy_no,)
    ).fetchone()
    return int(row[0])


def save_garage(connection: sqlite3.Connection, garage: GarageRecord) -> None:
    """Insert or replace a garage with all its fields."""
    connection.execute(
        "INSERT INTO garages (garage_id, name, city, network, active) VALUES (?, ?, ?, ?, ?) "
        "ON CONFLICT (garage_id) DO UPDATE SET name = excluded.name, city = excluded.city, "
        "network = excluded.network, active = excluded.active",
        (garage.garage_id, garage.name, garage.city, int(garage.network), int(garage.active)),
    )


def count_garage_claims(connection: sqlite3.Connection, garage_id: str) -> int:
    row = connection.execute(
        "SELECT COUNT(*) FROM claims WHERE garage_id = ?", (garage_id,)
    ).fetchone()
    return int(row[0])
