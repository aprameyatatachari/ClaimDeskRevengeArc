"""The claim PDF: a real file, scoped to its owner, with nothing internal in it."""

from __future__ import annotations

import re
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.features.claim_pdf import document
from tests.api.test_customer import NEHA, customer_claim, file_with_photo
from tests.conftest import sign_in


@pytest.fixture
def written(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """Every piece of text laid out on the page: embedded fonts make the bytes unreadable."""
    texts: list[str] = []
    for name in ("line_of_text", "facts"):
        original = getattr(document.ClaimDocument, name)

        def record(self: Any, content: Any, _original: Any = original, **options: Any) -> None:
            rows = [content] if isinstance(content, str) else list(content)
            texts.extend(row if isinstance(row, str) else ": ".join(row) for row in rows)
            _original(self, content if isinstance(content, str) else rows, **options)

        monkeypatch.setattr(document.ClaimDocument, name, record)
    return texts


def download(client: TestClient, claim_id: str) -> Any:
    return client.get(f"/api/customer/claims/{claim_id}/pdf")


def test_downloads_the_claim_as_a_named_pdf(client: TestClient, written: list[str]) -> None:
    sign_in(client, *NEHA)
    claim_id = file_with_photo(client).json()["claim_id"]

    response = download(client, claim_id)

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert f'filename="ClaimDesk-{claim_id}.pdf"' in response.headers["content-disposition"]
    assert response.content.startswith(b"%PDF-")
    assert "Approved payout: ₹6,750" in written
    assert "Status: Approved" in written
    assert document.UNSHOWN_TEXT_NOTE not in written


def test_says_so_when_the_font_cannot_show_the_description(
    client: TestClient, written: list[str]
) -> None:
    sign_in(client, *NEHA)
    description = "गाड़ी खंभे से टकराई 🚗 " + "Reversed into a pole. " * 60
    claim_id = file_with_photo(client, description=description).json()["claim_id"]

    assert download(client, claim_id).status_code == 200
    assert document.UNSHOWN_TEXT_NOTE in written


def test_an_unknown_payout_is_written_in_words(client: TestClient, written: list[str]) -> None:
    sign_in(client, *NEHA)
    body = customer_claim(estimate=[], documents_submitted=["RC", "DRIVING_LICENCE"])
    claim_id = file_with_photo(client, **body).json()["claim_id"]

    assert download(client, claim_id).status_code == 200
    assert any("waiting for the repair quotation" in text for text in written)
    assert not any(re.search(r"₹0\b", text) for text in written)


def test_a_recommended_rejection_stays_private(client: TestClient, written: list[str]) -> None:
    sign_in(client, *NEHA)
    declarations = customer_claim()["declarations"] | {"alcohol_involved": True}
    claim_id = file_with_photo(client, declarations=declarations).json()["claim_id"]

    assert download(client, claim_id).status_code == 200
    page = " ".join(written).lower()
    assert "status: under review" in page
    assert "reject" not in page
    assert "exclusion" not in page


def test_only_the_owner_can_download_it(client: TestClient) -> None:
    sign_in(client, *NEHA)
    claim_id = file_with_photo(client).json()["claim_id"]
    sign_in(client, "MP-1011", "")

    assert download(client, claim_id).status_code == 404
