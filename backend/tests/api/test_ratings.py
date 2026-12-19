"""Rating a finished claim, and what ops see of it."""

from __future__ import annotations

from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.conftest import sign_in, sign_in_staff

SETTLED = "CL-0104"
NEHA = ("MP-1006", "KA-03-LM-4321")


def rate(client: TestClient, claim_id: str = SETTLED, **body: Any) -> Any:
    return client.put(f"/api/customer/claims/{claim_id}/rating", json=body)


def satisfaction(client: TestClient) -> dict[str, Any]:
    sign_in_staff(client)
    result: dict[str, Any] = client.get("/api/ops/analytics").json()["satisfaction"]
    return result


@pytest.fixture(autouse=True)
def settled_claim(client: TestClient) -> None:
    sign_in_staff(client)
    response = client.patch(f"/api/ops/claims/{SETTLED}", json={"status": "SETTLED"})
    assert response.status_code == 200, response.text


def test_a_rating_reaches_the_claim_page_and_ops(client: TestClient) -> None:
    sign_in(client, *NEHA)

    response = rate(client, score=2, comment="  Took too long. ")

    assert response.status_code == 200, response.text
    assert response.json()["rating"]["comment"] == "Took too long."
    summary = satisfaction(client)
    assert summary["rated_claims"] == 1
    assert summary["average_score"] == 2
    assert summary["by_score"] == {"1": 0, "2": 1, "3": 0, "4": 0, "5": 0}
    assert [low["claim_id"] for low in summary["latest_low"]] == [SETTLED]
    assert client.get(f"/api/ops/claims/{SETTLED}").json()["rating"]["score"] == 2


def test_rating_again_replaces_the_first_answer(client: TestClient) -> None:
    sign_in(client, *NEHA)
    rate(client, score=1, comment="Slow.")

    rate(client, score=5)

    summary = satisfaction(client)
    assert (summary["rated_claims"], summary["average_score"]) == (1, 5)
    assert summary["latest_low"] == []


def test_an_open_claim_cannot_be_rated(client: TestClient) -> None:
    sign_in(client, "MP-1002", "MH-12-CD-5678")

    assert client.get("/api/customer/claims/CL-0115").json()["can_rate"] is False
    assert rate(client, "CL-0115", score=5).status_code == 409


def test_someone_elses_claim_cannot_be_rated(client: TestClient) -> None:
    sign_in(client, "MP-1002", "MH-12-CD-5678")

    assert rate(client, score=1).status_code == 404


@pytest.mark.parametrize(
    "body", [{"score": 0}, {"score": 6}, {"score": 4.5}, {}, {"score": 3, "comment": "x" * 501}]
)
def test_refuses_a_rating_out_of_range(client: TestClient, body: dict[str, Any]) -> None:
    sign_in(client, *NEHA)

    assert rate(client, **body).status_code == 422


def test_no_ratings_has_no_average(client: TestClient) -> None:
    summary = satisfaction(client)

    assert summary["average_score"] is None
    assert summary["rateable_claims"] > 0
