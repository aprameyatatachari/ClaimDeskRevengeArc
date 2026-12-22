"""When a claim photo was taken, and whether that fits the incident."""

from __future__ import annotations

from datetime import date, datetime

import pytest

from app.features.claims.photo_date import PhotoDateCheck, check_photo_date, read_taken_at
from tests.conftest import jpeg_bytes, png_bytes

INCIDENT = date(2026, 12, 8)
UPLOADED_AT = datetime(2026, 12, 10, 9, 0)


def test_reads_the_time_the_camera_recorded() -> None:
    assert read_taken_at(jpeg_bytes("2026:12:08 18:30:05")) == datetime(2026, 12, 8, 18, 30, 5)


@pytest.mark.parametrize(
    "content",
    [
        pytest.param(png_bytes(), id="no camera data"),
        pytest.param(jpeg_bytes("0000:00:00 00:00:00"), id="clock never set"),
        pytest.param(jpeg_bytes("yesterday"), id="not a date"),
        pytest.param(b"not an image", id="not an image"),
        pytest.param(jpeg_bytes("2026:12:08 18:30:05")[:40], id="cut short"),
    ],
)
def test_has_no_date_when_the_file_does_not_say(content: bytes) -> None:
    assert read_taken_at(content) is None


@pytest.mark.parametrize(
    ("taken_at", "expected"),
    [
        (None, PhotoDateCheck.UNKNOWN),
        (datetime(2026, 12, 7, 23, 59), PhotoDateCheck.BEFORE_INCIDENT),
        (datetime(2026, 12, 8, 0, 0), PhotoDateCheck.OK),
        (datetime(2026, 12, 11, 9, 0), PhotoDateCheck.OK),
        (datetime(2026, 12, 11, 9, 1), PhotoDateCheck.AFTER_UPLOAD),
    ],
)
def test_compares_the_date_with_the_incident(
    taken_at: datetime | None, expected: PhotoDateCheck
) -> None:
    assert check_photo_date(taken_at, INCIDENT, UPLOADED_AT) == expected
