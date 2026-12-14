"""Check that an upload is a real, reasonably sized photo before storing it."""

from __future__ import annotations

from io import BytesIO

from PIL import Image, UnidentifiedImageError

from app.shared.errors import InvalidInputError

ALLOWED_FORMATS = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp"}
MAX_FILENAME_LENGTH = 120
MAX_PHOTOS_PER_UPLOAD = 10


def clean_filename(filename: str | None) -> str:
    """Keep only the base name, trimmed, so paths never leak into storage."""
    base = (filename or "photo").replace("\\", "/").rsplit("/", 1)[-1].strip() or "photo"
    return base[:MAX_FILENAME_LENGTH]


def detect_media_type(content: bytes, filename: str, max_bytes: int) -> str:
    """Return the verified media type of an image upload.

    Raises:
        InvalidInputError: empty, too large, not decodable, or not JPEG, PNG or WebP.
    """
    if not content:
        raise InvalidInputError(f"{filename} is empty.")
    if len(content) > max_bytes:
        limit_mb = max_bytes // (1024 * 1024)
        raise InvalidInputError(f"{filename} is larger than {limit_mb} MB.")
    try:
        with Image.open(BytesIO(content)) as image:
            image_format = image.format or ""
            image.verify()
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as error:
        raise InvalidInputError(f"{filename} isn't a photo we can open.") from error
    media_type = ALLOWED_FORMATS.get(image_format)
    if media_type is None:
        raise InvalidInputError(f"{filename} must be a JPEG, PNG or WebP photo.")
    return media_type
