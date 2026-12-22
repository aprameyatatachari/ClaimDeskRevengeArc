"""Turn an uploaded quote, a photo or a PDF, into page images a vision model can read."""

from __future__ import annotations

import base64
from dataclasses import dataclass
from io import BytesIO
from threading import Lock

import pypdfium2
from PIL import Image, ImageOps

from app.features.photos.validation import detect_media_type
from app.shared.errors import InvalidInputError

# Larger than a claim photo's limit: phone cameras often pass 5 MB, and nothing is stored.
MAX_QUOTE_BYTES = 10 * 1024 * 1024
# Groq's vision model takes at most three images per request.
MAX_PAGES = 3
# Small print on a full A4 page stays legible at this size.
MAX_SIDE_PIXELS = 2048
JPEG_QUALITY = 85
PDF_MAGIC = b"%PDF-"
# PDFium isn't thread-safe, and requests run in a thread pool.
_pdfium_lock = Lock()


@dataclass(frozen=True)
class QuotePages:
    """The page images as data URLs, and how many pages were left out."""

    image_urls: list[str]
    unread_pages: int


def load_pages(content: bytes, filename: str) -> QuotePages:
    """The first pages of a PDF, or a photo as a single page.

    Raises:
        InvalidInputError: too large, locked, damaged, or neither a photo nor a PDF.
    """
    if len(content) > MAX_QUOTE_BYTES:
        limit_mb = MAX_QUOTE_BYTES // (1024 * 1024)
        raise InvalidInputError(f"{filename} is larger than {limit_mb} MB.")
    if content.startswith(PDF_MAGIC):
        return _pdf_pages(content, filename)
    return QuotePages([_to_data_url(_open_photo(content, filename))], unread_pages=0)


def _open_photo(content: bytes, filename: str) -> Image.Image:
    try:
        detect_media_type(content, filename, MAX_QUOTE_BYTES)
        with Image.open(BytesIO(content)) as photo:
            # Phones store sideways photos upright only in the metadata, which is dropped here.
            return ImageOps.exif_transpose(photo).convert("RGB")
    except (Image.DecompressionBombError, OSError, ValueError) as error:
        raise InvalidInputError(f"{filename} isn't a photo we can open.") from error


def _pdf_pages(content: bytes, filename: str) -> QuotePages:
    try:
        with _pdfium_lock, pypdfium2.PdfDocument(content) as document:
            page_count = len(document)
            urls = [
                _to_data_url(_render_page(document[index]))
                for index in range(min(page_count, MAX_PAGES))
            ]
    except pypdfium2.PdfiumError as error:
        raise InvalidInputError(
            f"{filename} can't be opened. It may be locked or damaged."
        ) from error
    if not urls:
        raise InvalidInputError(f"{filename} has no pages.")
    return QuotePages(urls, unread_pages=page_count - len(urls))


def _render_page(page: pypdfium2.PdfPage) -> Image.Image:
    # Scaling to a fixed size also bounds the memory an oversized page can take.
    scale = MAX_SIDE_PIXELS / max(*page.get_size(), 1)
    image: Image.Image = page.render(scale=scale).to_pil()
    return image.convert("RGB")


def _to_data_url(image: Image.Image) -> str:
    """A resized JPEG. Re-encoding also leaves out the photo's location and other metadata."""
    resized = image.copy()
    resized.thumbnail((MAX_SIDE_PIXELS, MAX_SIDE_PIXELS))
    buffer = BytesIO()
    resized.save(buffer, format="JPEG", quality=JPEG_QUALITY)
    return f"data:image/jpeg;base64,{base64.b64encode(buffer.getvalue()).decode('ascii')}"
