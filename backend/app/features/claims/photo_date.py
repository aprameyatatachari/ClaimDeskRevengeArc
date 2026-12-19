"""When a claim photo was taken, and whether that fits the incident it is meant to show."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from enum import StrEnum
from io import BytesIO

from PIL import Image, UnidentifiedImageError

EXIF_IFD = 0x8769
DATE_TIME_ORIGINAL = 0x9003
EXIF_TIME_FORMAT = "%Y:%m:%d %H:%M:%S"
# A phone set to another time zone can be most of a day ahead of us.
CLOCK_TOLERANCE = timedelta(days=1)


class PhotoDateCheck(StrEnum):
    OK = "ok"
    BEFORE_INCIDENT = "before_incident"
    # The camera's clock is wrong, so its date proves nothing either way.
    AFTER_UPLOAD = "after_upload"
    # Screenshots and photos sent through WhatsApp carry no date. It isn't suspicious by itself.
    UNKNOWN = "unknown"


def read_taken_at(content: bytes) -> datetime | None:
    """The camera's own local time for a photo, or None when the file doesn't say.

    Only the original capture time counts. The file's "modified" time changes with any edit.
    """
    try:
        with Image.open(BytesIO(content)) as image:
            written = image.getexif().get_ifd(EXIF_IFD).get(DATE_TIME_ORIGINAL)
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, SyntaxError, ValueError):
        return None
    if not isinstance(written, str):
        return None
    try:
        return datetime.strptime(written.strip("\x00 "), EXIF_TIME_FORMAT)
    except ValueError:
        return None


def check_photo_date(
    taken_at: datetime | None, incident_date: date, uploaded_at: datetime
) -> PhotoDateCheck:
    """Compare a photo's date with the incident. A hint for a reviewer, never a decision."""
    if taken_at is None:
        return PhotoDateCheck.UNKNOWN
    if taken_at > uploaded_at + CLOCK_TOLERANCE:
        return PhotoDateCheck.AFTER_UPLOAD
    if taken_at.date() < incident_date:
        return PhotoDateCheck.BEFORE_INCIDENT
    return PhotoDateCheck.OK
