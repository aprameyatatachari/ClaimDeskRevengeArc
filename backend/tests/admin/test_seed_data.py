"""Checks that the demo policies and garages stay consistent as they grow."""

from __future__ import annotations

import json
from datetime import date, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.config.settings import BACKEND_ROOT
from app.features.reference.repository import normalize_registration

DATA_DIR = BACKEND_ROOT / "data"
BUDGET_IDV_CEILING_INR = 200_000
LUXURY_IDV_FLOOR_INR = 10_000_000


def read_seed(name: str) -> list[dict[str, Any]]:
    content: dict[str, list[dict[str, Any]]] = json.loads(
        (DATA_DIR / f"{name}.json").read_text(encoding="utf-8")
    )
    return content[name]


POLICIES = read_seed("policies")
GARAGES = read_seed("garages")


def test_policy_numbers_and_registrations_are_unique() -> None:
    policy_numbers = [policy["policy_no"] for policy in POLICIES]
    registrations = [normalize_registration(policy["vehicle"]["reg_no"]) for policy in POLICIES]

    assert len(set(policy_numbers)) == len(policy_numbers)
    assert len(set(registrations)) == len(registrations)


def test_garage_ids_are_unique() -> None:
    garage_ids = [garage["garage_id"] for garage in GARAGES]

    assert len(set(garage_ids)) == len(garage_ids)


@pytest.mark.parametrize("policy", POLICIES, ids=lambda policy: policy["policy_no"])
def test_policy_runs_one_year_from_after_first_registration(policy: dict[str, Any]) -> None:
    first_registration = date.fromisoformat(policy["vehicle"]["first_registration_date"])
    start = date.fromisoformat(policy["start_date"])
    end = date.fromisoformat(policy["end_date"])

    assert first_registration <= start
    assert end == start.replace(year=start.year + 1) - timedelta(days=1)


@pytest.mark.parametrize("policy", POLICIES, ids=lambda policy: policy["policy_no"])
def test_every_policy_city_has_a_cashless_garage(policy: dict[str, Any]) -> None:
    network_cities = {garage["city"] for garage in GARAGES if garage["network"]}

    assert policy["city"] in network_cities


def test_vehicles_span_budget_to_luxury() -> None:
    insured_values = [policy["idv_inr"] for policy in POLICIES]

    assert min(insured_values) < BUDGET_IDV_CEILING_INR
    assert max(insured_values) > LUXURY_IDV_FLOOR_INR


def test_luxury_policy_holder_can_sign_in_and_see_local_garages(client: TestClient) -> None:
    response = client.post(
        "/api/customer/session",
        json={"email": "aditya@demo.claimdesk.test", "password": "claimdesk-demo"},
    )
    garages = client.get("/api/garages").json()

    assert response.status_code == 200, response.text
    assert {"G-07", "G-12", "G-13"} <= {
        garage["garage_id"] for garage in garages if garage["city"] == "Mumbai"
    }
