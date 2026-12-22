"""Reading a garage's quote with a vision model, faked so no test calls the network."""

from __future__ import annotations

import base64
import io
import json
from typing import Any

import pytest
from fastapi.testclient import TestClient
from fpdf import FPDF
from PIL import Image

from app.features.agents import ModelCallError, get_vision_model
from app.features.quote_scan.pages import MAX_QUOTE_BYTES, MAX_SIDE_PIXELS
from tests.conftest import png_bytes, sign_in

NEHA = ("MP-1006", "ka 03 lm 4321")
BUMPER = {"item": "Rear bumper", "part_type": "plastic", "amount_inr": 8500}
ORIENTATION_TAG = 0x0112
ROTATED_90 = 6


class FakeVisionModel:
    """Answers with one fixed reply and keeps the images it was shown."""

    def __init__(self, reply: str | ModelCallError) -> None:
        self._reply = reply
        self.image_urls: list[str] = []

    def answer_in_json(self, instructions: str, image_urls: list[str]) -> str:
        self.image_urls = image_urls
        if isinstance(self._reply, ModelCallError):
            raise self._reply
        return self._reply

    def shown_images(self) -> list[Image.Image]:
        return [
            Image.open(io.BytesIO(base64.b64decode(url.split(",", 1)[1])))
            for url in self.image_urls
        ]


def use_vision(client: TestClient, reply: Any) -> FakeVisionModel:
    """Make the app read quotes with a fake that gives this reply."""
    is_raw = isinstance(reply, str | ModelCallError)
    model = FakeVisionModel(reply if is_raw else json.dumps(reply))
    app: Any = client.app
    app.dependency_overrides[get_vision_model] = lambda: model
    return model


def scan(client: TestClient, content: bytes, filename: str = "quote.png") -> Any:
    return client.post("/api/customer/quote-scan", files={"file": (filename, content)})


def pdf_bytes(pages: int) -> bytes:
    document = FPDF()
    for _ in range(pages):
        document.add_page()
    return bytes(document.output())


@pytest.fixture
def customer(client: TestClient) -> TestClient:
    sign_in(client, *NEHA)
    return client


def test_reads_the_lines_and_totals_of_a_photo(customer: TestClient) -> None:
    use_vision(customer, {"lines": [BUMPER], "printed_totals": [8500, 10030]})

    response = scan(customer, png_bytes())

    assert response.status_code == 200
    assert response.json() == {
        "lines": [BUMPER],
        "printed_totals": [8500, 10030],
        "unread_pages": 0,
    }


@pytest.mark.parametrize("amount", [8500.0, "8500", "₹8,500.00", "8,499.60"])
def test_accepts_amounts_written_other_ways(customer: TestClient, amount: Any) -> None:
    use_vision(customer, {"lines": [BUMPER | {"amount_inr": amount}]})

    assert scan(customer, png_bytes()).json()["lines"] == [BUMPER]


@pytest.mark.parametrize(
    "bad_line",
    [
        "Rear bumper 8500",
        {"item": "", "part_type": "plastic", "amount_inr": 100},
        {"item": "Discount", "part_type": "labour", "amount_inr": -500},
        {"item": "Clip", "part_type": "plastic", "amount_inr": 0},
        {"item": "Clip", "part_type": "plastic", "amount_inr": None},
        {"item": "Clip", "part_type": "plastic", "amount_inr": "NaN"},
        {"item": "Clip", "part_type": "plastic", "amount_inr": "Infinity"},
    ],
)
def test_drops_lines_that_are_not_usable(customer: TestClient, bad_line: Any) -> None:
    use_vision(customer, {"lines": [bad_line, BUMPER], "printed_totals": []})

    assert scan(customer, png_bytes()).json()["lines"] == [BUMPER]


@pytest.mark.parametrize("part_type", ["total", "carbon", None])
def test_treats_an_unknown_material_as_metal(customer: TestClient, part_type: Any) -> None:
    use_vision(customer, {"lines": [BUMPER | {"part_type": part_type}]})

    assert scan(customer, png_bytes()).json()["lines"] == [BUMPER | {"part_type": "metal"}]


@pytest.mark.parametrize("reply", ["not json", "[]", '{"lines": "none"}'])
def test_an_unusable_reply_is_a_model_error(customer: TestClient, reply: str) -> None:
    use_vision(customer, reply)

    assert scan(customer, png_bytes()).status_code == 502


def test_passes_on_a_failed_model_call(customer: TestClient) -> None:
    use_vision(customer, ModelCallError("Couldn't reach the AI model. Try again."))

    assert scan(customer, png_bytes()).status_code == 502


def test_reads_the_first_three_pages_of_a_pdf_and_counts_the_rest(customer: TestClient) -> None:
    model = use_vision(customer, {"lines": [BUMPER], "printed_totals": []})

    response = scan(customer, pdf_bytes(pages=5), "quote.pdf")

    assert response.json()["unread_pages"] == 2
    images = model.shown_images()
    assert len(images) == 3
    assert all(max(image.size) <= MAX_SIDE_PIXELS for image in images)


def test_turns_a_sideways_photo_upright_and_drops_its_metadata(customer: TestClient) -> None:
    model = use_vision(customer, {"lines": []})
    exif = Image.Exif()
    exif[ORIENTATION_TAG] = ROTATED_90
    photo = io.BytesIO()
    Image.new("RGB", (4000, 1000), "white").save(photo, format="JPEG", exif=exif)

    scan(customer, photo.getvalue(), "quote.jpg")

    [image] = model.shown_images()
    assert image.size == (MAX_SIDE_PIXELS // 4, MAX_SIDE_PIXELS)
    assert not image.getexif()


@pytest.mark.parametrize(
    "content",
    [b"", b"hello", b"%PDF-1.7 broken", b"x" * (MAX_QUOTE_BYTES + 1)],
    ids=["empty", "text", "broken-pdf", "too-large"],
)
def test_refuses_files_it_cannot_open(customer: TestClient, content: bytes) -> None:
    use_vision(customer, {"lines": [BUMPER]})

    assert scan(customer, content).status_code == 422


def test_needs_a_signed_in_customer(client: TestClient) -> None:
    use_vision(client, {"lines": [BUMPER]})

    assert scan(client, png_bytes()).status_code == 401


def test_is_unavailable_without_a_vision_model(customer: TestClient) -> None:
    assert scan(customer, png_bytes()).status_code == 503
