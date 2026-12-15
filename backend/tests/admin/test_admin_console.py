"""The admin console: policies, garages and customer accounts, for admins only."""

from __future__ import annotations

import json
from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.api.test_customer import customer_claim
from tests.conftest import (
    DEMO_PASSWORD,
    OPS_EMAIL,
    SENIOR_OPS_EMAIL,
    TEST_PASSWORD,
    png_bytes,
    sign_in,
    sign_in_staff,
)

NEHA_ID = "U-CUST-NEHA"
FREE_POLICY = "MP-1001"


def new_policy(**overrides: Any) -> dict[str, Any]:
    return {
        "holder_first_name": "Ishaan",
        "city": "Chennai",
        "make_model": "Tata Nexon EV",
        "reg_no": "TN-09-ZZ-4242",
        "first_registration_date": "2025-01-15",
        "idv_inr": 1_200_000,
        "start_date": "2026-01-15",
        "end_date": "2027-01-14",
        "zero_dep_addon": True,
        "ncb_percent": 0,
        "base_od_premium_inr": 21_000,
    } | overrides


@pytest.fixture
def admin(client: TestClient) -> TestClient:
    sign_in_staff(client)
    return client


@pytest.mark.parametrize("email", [OPS_EMAIL, SENIOR_OPS_EMAIL])
@pytest.mark.parametrize(
    "path", ["/api/admin/policies", "/api/admin/garages", "/api/admin/customers"]
)
def test_only_admins_reach_the_console(client: TestClient, email: str, path: str) -> None:
    sign_in_staff(client, email)

    assert client.get(path).status_code == 403


def test_the_console_needs_a_staff_session(client: TestClient) -> None:
    assert client.get("/api/admin/policies").status_code == 401


def test_admin_creates_a_policy_with_the_next_number(admin: TestClient) -> None:
    response = admin.post("/api/admin/policies", json=new_policy())

    assert response.status_code == 201
    created = response.json()
    assert created["policy_no"] == "MP-1030"
    assert created["vehicle"]["reg_no"] == "TN-09-ZZ-4242"
    assert created["claims"] == 0
    assert created["account"] is None


def test_a_new_policy_can_be_registered_by_its_customer(admin: TestClient) -> None:
    policy_no = admin.post("/api/admin/policies", json=new_policy()).json()["policy_no"]

    response = admin.post(
        "/api/customer/register",
        json={
            "full_name": "Ishaan Rao",
            "email": "ishaan@example.test",
            "password": TEST_PASSWORD,
            "policy_no": policy_no,
            "reg_no": "tn 09 zz 4242",
        },
    )

    assert response.status_code == 201


@pytest.mark.parametrize(
    "overrides",
    [
        {"ncb_percent": 30},
        {"end_date": "2025-12-31"},
        {"first_registration_date": "2026-06-01"},
        {"idv_inr": 0},
        {"holder_first_name": "  "},
    ],
    ids=["ncb-off-ladder", "ends-before-start", "registered-after-start", "zero-idv", "blank-name"],
)
def test_policy_input_is_checked(admin: TestClient, overrides: dict[str, Any]) -> None:
    assert admin.post("/api/admin/policies", json=new_policy(**overrides)).status_code == 422


def test_admin_edits_a_policy(admin: TestClient) -> None:
    response = admin.put(
        f"/api/admin/policies/{FREE_POLICY}",
        json=new_policy(reg_no="KA-01-AB-1234", ncb_percent=25, idv_inr=640_000),
    )

    assert response.status_code == 200
    assert response.json()["ncb_percent"] == 25
    assert response.json()["idv_inr"] == 640_000


def test_a_policy_with_claims_cannot_be_deleted(admin: TestClient) -> None:
    assert admin.delete("/api/admin/policies/MP-1006").status_code == 409


def test_an_unused_policy_can_be_deleted(admin: TestClient) -> None:
    policy_no = admin.post("/api/admin/policies", json=new_policy()).json()["policy_no"]

    assert admin.delete(f"/api/admin/policies/{policy_no}").status_code == 204
    assert admin.delete(f"/api/admin/policies/{policy_no}").status_code == 404


def test_admin_adds_a_garage_customers_can_choose(admin: TestClient) -> None:
    response = admin.post(
        "/api/admin/garages", json={"name": "Marina Motors", "city": "Chennai", "network": True}
    )

    garage = response.json()
    assert response.status_code == 201
    assert garage["garage_id"] == "G-29"
    assert garage["garage_id"] in {row["garage_id"] for row in admin.get("/api/garages").json()}


def test_removing_a_used_garage_only_switches_it_off(admin: TestClient) -> None:
    used = "G-01"

    response = admin.delete(f"/api/admin/garages/{used}")

    assert response.json()["deleted"] is False
    assert used not in {row["garage_id"] for row in admin.get("/api/garages").json()}
    listed = {row["garage_id"]: row for row in admin.get("/api/admin/garages").json()}
    assert listed[used]["active"] is False
    # Old claims still show their garage.
    assert admin.get("/api/ops/claims/CL-0104").json()["garage"]["garage_id"] == used


def test_removing_an_unused_garage_deletes_it(admin: TestClient) -> None:
    garage_id = admin.post(
        "/api/admin/garages", json={"name": "Temp", "city": "Chennai", "network": False}
    ).json()["garage_id"]

    assert admin.delete(f"/api/admin/garages/{garage_id}").json()["deleted"] is True
    assert garage_id not in {row["garage_id"] for row in admin.get("/api/admin/garages").json()}


def test_a_removed_garage_can_come_back(admin: TestClient) -> None:
    admin.delete("/api/admin/garages/G-01")

    response = admin.put(
        "/api/admin/garages/G-01",
        json={"name": "Silk Board Motors", "city": "Bengaluru", "network": True, "active": True},
    )

    assert response.json()["active"] is True
    assert "G-01" in {row["garage_id"] for row in admin.get("/api/garages").json()}


def test_admin_lists_customers_with_their_policies(admin: TestClient) -> None:
    customers = {row["user_id"]: row for row in admin.get("/api/admin/customers").json()}

    assert customers[NEHA_ID]["policy_nos"] == ["MP-1006"]
    assert customers[NEHA_ID]["is_active"] is True
    assert "password_hash" not in customers[NEHA_ID]


def test_admin_creates_a_customer_who_can_sign_in(admin: TestClient) -> None:
    response = admin.post(
        "/api/admin/customers",
        json={
            "full_name": "Arjun Rao",
            "email": "arjun@example.test",
            "password": TEST_PASSWORD,
            "policy_nos": [FREE_POLICY],
        },
    )

    assert response.status_code == 201
    signed_in = admin.post(
        "/api/customer/session", json={"email": "arjun@example.test", "password": TEST_PASSWORD}
    )
    assert signed_in.json()["policy"]["policy_no"] == FREE_POLICY


def test_a_customer_needs_a_free_policy(admin: TestClient) -> None:
    body = {
        "full_name": "Copy Cat",
        "email": "copy@example.test",
        "password": TEST_PASSWORD,
        "policy_nos": ["MP-1006"],
    }

    assert admin.post("/api/admin/customers", json=body).status_code == 409
    assert admin.post("/api/admin/customers", json=body | {"policy_nos": []}).status_code == 422


def test_switching_a_customer_off_ends_their_access(client: TestClient) -> None:
    sign_in(client, "MP-1006", "KA-03-LM-4321")
    sign_in_staff(client)

    client.patch(f"/api/admin/customers/{NEHA_ID}", json={"is_active": False})

    assert client.get("/api/customer/claims").status_code == 401
    retry = client.post(
        "/api/customer/session",
        json={"email": "neha@demo.claimdesk.test", "password": DEMO_PASSWORD},
    )
    assert retry.status_code == 401


def test_admin_resets_a_password(admin: TestClient) -> None:
    admin.patch(f"/api/admin/customers/{NEHA_ID}", json={"password": "a-brand-new-password"})

    response = admin.post(
        "/api/customer/session",
        json={"email": "neha@demo.claimdesk.test", "password": "a-brand-new-password"},
    )

    assert response.status_code == 200


def test_an_email_cannot_move_onto_another_account(admin: TestClient) -> None:
    response = admin.patch(
        f"/api/admin/customers/{NEHA_ID}", json={"email": "manoj@demo.claimdesk.test"}
    )

    assert response.status_code == 409


def test_linking_and_unlinking_policies(admin: TestClient) -> None:
    linked = admin.post(f"/api/admin/customers/{NEHA_ID}/policies", json={"policy_no": "mp-1001"})
    unlinked = admin.delete(f"/api/admin/customers/{NEHA_ID}/policies/MP-1006")

    assert linked.json()["policy_nos"] == ["MP-1001", "MP-1006"]
    assert unlinked.json()["policy_nos"] == ["MP-1001"]


def test_the_last_policy_stays_on_the_account(admin: TestClient) -> None:
    response = admin.delete(f"/api/admin/customers/{NEHA_ID}/policies/MP-1006")

    assert response.status_code == 409


def test_deleting_a_customer_frees_their_policy(admin: TestClient) -> None:
    assert admin.delete(f"/api/admin/customers/{NEHA_ID}").status_code == 204

    policies = {row["policy_no"]: row for row in admin.get("/api/admin/policies").json()}
    assert policies["MP-1006"]["account"] is None
    assert policies["MP-1006"]["claims"] > 0


def test_staff_accounts_are_not_customers(admin: TestClient) -> None:
    assert (
        admin.patch("/api/admin/customers/U-STAFF-OPS", json={"is_active": False}).status_code
        == 404
    )


def test_a_removed_garage_cannot_take_new_claims(admin: TestClient) -> None:
    admin.delete("/api/admin/garages/G-01")
    sign_in(admin, "MP-1006", "KA-03-LM-4321")

    response = admin.post(
        "/api/customer/claims",
        data={"claim": json.dumps(customer_claim())},
        files=[("files", ("bumper.png", png_bytes(), "image/png"))],
    )

    assert response.status_code == 422
    assert "no longer takes" in response.json()["detail"]
