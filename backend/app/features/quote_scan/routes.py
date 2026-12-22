"""The endpoint that reads a garage's quote for the customer's estimate."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, UploadFile

from app.features.agents import VisionModel, get_vision_model
from app.features.customer_session.session import current_policy_no
from app.features.photos.validation import clean_filename
from app.features.quote_scan.pages import MAX_QUOTE_BYTES, load_pages
from app.features.quote_scan.service import QuoteReading, read_quote

router = APIRouter(prefix="/api/customer", tags=["quote scan"])


@router.post("/quote-scan", dependencies=[Depends(current_policy_no)])
def scan_quote(
    file: UploadFile, model: Annotated[VisionModel, Depends(get_vision_model)]
) -> QuoteReading:
    """Read a photo or PDF of a quote into estimate lines. The file isn't stored."""
    content = file.file.read(MAX_QUOTE_BYTES + 1)
    return read_quote(model, load_pages(content, clean_filename(file.filename)))
