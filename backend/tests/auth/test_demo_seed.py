"""Demo accounts must not stop the API from starting on an older database."""

from __future__ import annotations

import json
import shutil
from dataclasses import replace
from pathlib import Path

import pytest

from app.features.auth.seed import load_demo_users
from app.features.customer_session import repository as customer_accounts
from app.main import initialise_database
from app.shared.database import connect, transaction
from tests.conftest import make_settings

MISSING_POLICY = "MP-1027"


def test_demo_customers_skip_policies_the_database_does_not_have(
    tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    # A database seeded before MP-1027 was added to policies.json, so the demo
    # customer who holds it has a policy the database has never heard of.
    settings = make_settings(tmp_path / "claimdesk.sqlite3")
    initialise_database(settings)
    connection = connect(settings.database_path)
    try:
        with transaction(connection):
            connection.execute("DELETE FROM customer_policies")
            connection.execute("DELETE FROM users WHERE role = 'customer'")
            connection.execute("DELETE FROM policies WHERE policy_no = ?", (MISSING_POLICY,))

        with transaction(connection):
            created = load_demo_users(connection, settings.data_dir)

        assert created == len(_demo_customers(settings.data_dir))
        assert customer_accounts.owner_of(connection, MISSING_POLICY) is None
        assert customer_accounts.owner_of(connection, "MP-1006") is not None
        assert MISSING_POLICY in caplog.text
    finally:
        connection.close()


def test_api_starts_on_a_database_missing_a_demo_policy(tmp_path: Path) -> None:
    data_dir = tmp_path / "data"
    shutil.copytree(make_settings(tmp_path / "unused").data_dir, data_dir)
    users_file = data_dir / "users.json"
    users = json.loads(users_file.read_text(encoding="utf-8"))
    users["customers"][0]["policies"].append("MP-9999")
    users_file.write_text(json.dumps(users), encoding="utf-8")
    settings = replace(make_settings(tmp_path / "claimdesk.sqlite3"), data_dir=data_dir)

    initialise_database(settings)

    connection = connect(settings.database_path)
    try:
        assert customer_accounts.owner_of(connection, "MP-9999") is None
    finally:
        connection.close()


def _demo_customers(data_dir: Path) -> list[object]:
    users = json.loads((data_dir / "users.json").read_text(encoding="utf-8"))
    customers: list[object] = users["customers"]
    return customers
