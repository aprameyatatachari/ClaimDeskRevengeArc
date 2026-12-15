"""Customer accounts: register with a policy, sign in with email and password, switch policies."""

from __future__ import annotations

from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.conftest import DEMO_PASSWORD, TEST_PASSWORD, sign_in, sign_in_staff

NEHA_EMAIL = "neha@demo.claimdesk.test"
# Free policies: in policies.json but on no demo account.
FREE_POLICY = ("MP-1001", "KA-01-AB-1234")
OTHER_FREE_POLICY = ("MP-1003", "TS-09-EF-2468")


def registration(**overrides: Any) -> dict[str, Any]:
    policy_no, reg_no = FREE_POLICY
    return {
        "full_name": "Rahul Verma",
        "email": "rahul@example.test",
        "password": TEST_PASSWORD,
        "policy_no": policy_no,
        "reg_no": reg_no,
    } | overrides


def test_demo_customer_signs_in_with_email_and_password(client: TestClient) -> None:
    response = client.post(
        "/api/customer/session", json={"email": NEHA_EMAIL, "password": DEMO_PASSWORD}
    )

    body = response.json()
    assert response.status_code == 200
    assert body["account"]["full_name"] == "Neha Kulkarni"
    assert body["policy"]["holder_first_name"] == "Neha"
    assert body["ncb_at_stake_inr"] == 4000
    assert [item["policy_no"] for item in body["policies"]] == ["MP-1006"]
    assert "password_hash" not in str(body)


def test_wrong_password_is_refused(client: TestClient) -> None:
    response = client.post(
        "/api/customer/session", json={"email": NEHA_EMAIL, "password": "not-it"}
    )

    assert response.status_code == 401


def test_staff_cannot_sign_in_as_a_customer(client: TestClient) -> None:
    response = client.post(
        "/api/customer/session",
        json={"email": "admin@claimdesk.test", "password": DEMO_PASSWORD},
    )

    assert response.status_code == 401


def test_customers_cannot_sign_in_to_the_ops_desk(client: TestClient) -> None:
    response = client.post(
        "/api/staff/session", json={"email": NEHA_EMAIL, "password": DEMO_PASSWORD}
    )

    assert response.status_code == 401


def test_registering_needs_the_matching_registration(client: TestClient) -> None:
    response = client.post("/api/customer/register", json=registration(reg_no="KA-01-ZZ-0000"))

    assert response.status_code == 404


def test_registering_opens_the_new_account(client: TestClient) -> None:
    response = client.post("/api/customer/register", json=registration())

    assert response.status_code == 201
    assert response.json()["policy"]["policy_no"] == FREE_POLICY[0]
    assert client.get("/api/customer/claims").status_code == 200


def test_registered_customer_can_sign_in_later(client: TestClient) -> None:
    client.post("/api/customer/register", json=registration(email="Rahul@Example.TEST"))
    client.delete("/api/customer/session")

    response = client.post(
        "/api/customer/session", json={"email": "rahul@example.test", "password": TEST_PASSWORD}
    )

    assert response.status_code == 200


def test_a_policy_on_another_account_cannot_be_registered(client: TestClient) -> None:
    response = client.post(
        "/api/customer/register",
        json=registration(policy_no="MP-1006", reg_no="KA-03-LM-4321"),
    )

    assert response.status_code == 409


def test_an_email_can_only_be_used_once(client: TestClient) -> None:
    client.post("/api/customer/register", json=registration())
    second = registration(email="rahul@example.test")
    second["policy_no"], second["reg_no"] = OTHER_FREE_POLICY

    assert client.post("/api/customer/register", json=second).status_code == 409


@pytest.mark.parametrize(
    "field,value",
    [("password", "short"), ("email", "not-an-email"), ("full_name", "   ")],
)
def test_registration_checks_its_fields(client: TestClient, field: str, value: str) -> None:
    response = client.post("/api/customer/register", json=registration(**{field: value}))

    assert response.status_code == 422


def test_adding_and_switching_policies(client: TestClient) -> None:
    client.post("/api/customer/register", json=registration())
    policy_no, reg_no = OTHER_FREE_POLICY

    added = client.post("/api/customer/policies", json={"policy_no": policy_no, "reg_no": reg_no})
    switched = client.put("/api/customer/session/policy", json={"policy_no": FREE_POLICY[0]})

    assert added.status_code == 201
    assert added.json()["policy"]["policy_no"] == policy_no
    assert len(added.json()["policies"]) == 2
    assert switched.json()["policy"]["policy_no"] == FREE_POLICY[0]


def test_cannot_switch_to_someone_elses_policy(client: TestClient) -> None:
    sign_in(client, "MP-1006", "KA-03-LM-4321")

    response = client.put("/api/customer/session/policy", json={"policy_no": "MP-1011"})

    assert response.status_code == 404


def test_claims_stay_scoped_to_the_active_policy(client: TestClient) -> None:
    sign_in(client, "MP-1006", "KA-03-LM-4321")

    claims = client.get("/api/customer/claims").json()

    assert claims
    assert {claim["policy_no"] for claim in claims} == {"MP-1006"}


def test_a_staff_cookie_does_not_open_customer_pages(client: TestClient) -> None:
    sign_in_staff(client)

    assert client.get("/api/customer/claims").status_code == 401


def test_an_old_policy_number_cookie_is_refused(client: TestClient) -> None:
    from itsdangerous import URLSafeTimedSerializer

    old = URLSafeTimedSerializer("test-secret", salt="claimdesk.customer-session").dumps(
        {"policy_no": "MP-1006"}
    )
    client.cookies.set("claimdesk_session", str(old))

    assert client.get("/api/customer/claims").status_code == 401
