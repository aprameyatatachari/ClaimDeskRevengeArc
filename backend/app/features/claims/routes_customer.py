"""Customer app endpoints. Every claim read or write is scoped to the signed-in policy."""

from __future__ import annotations

import json
from dataclasses import asdict
from typing import Annotated, Any

from fastapi import APIRouter, Depends, File, Form, Response, UploadFile, status
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError
from starlette.concurrency import run_in_threadpool

from app.features.claims import (
    activity,
    customer_service,
    policy_health,
    ratings,
    repository,
    take_back,
    views,
)
from app.features.claims.drafts import build_draft
from app.features.claims.schemas import (
    CustomerClaimIn,
    DocumentsIn,
    EstimatePreviewIn,
    NcbDecisionIn,
    RatingIn,
)
from app.features.claims.triage_service import PhotoUpload, file_claim
from app.features.customer_session.session import current_policy_no
from app.features.engine import (
    ClaimInput,
    ClaimType,
    Declarations,
    compute_payout,
    ncb_at_stake_inr,
)
from app.features.photos.validation import (
    MAX_PHOTOS_PER_UPLOAD,
    clean_filename,
    detect_media_type,
)
from app.features.reference.repository import (
    PolicyRecord,
    get_garage,
    get_policy,
)
from app.shared.clock import now_ist
from app.shared.database import transaction
from app.shared.dependencies import AppSettings, Connection
from app.shared.errors import InvalidInputError, NotFoundError, UnauthorizedError

router = APIRouter(prefix="/api/customer", tags=["customer"])
PolicyNo = Annotated[str, Depends(current_policy_no)]
NO_EXCLUSION = Declarations(True, False, False, "collision")


async def _read_photos(files: list[UploadFile], max_bytes: int) -> tuple[PhotoUpload, ...]:
    if len(files) > MAX_PHOTOS_PER_UPLOAD:
        raise InvalidInputError(f"Upload up to {MAX_PHOTOS_PER_UPLOAD} photos at a time.")
    photos: list[PhotoUpload] = []
    for upload in files:
        name = clean_filename(upload.filename)
        content = await upload.read(max_bytes + 1)
        photos.append(PhotoUpload(name, detect_media_type(content, name, max_bytes), content))
    return tuple(photos)


def _load_policy(connection: Connection, policy_no: str) -> PolicyRecord:
    policy = get_policy(connection, policy_no)
    if policy is None:
        raise UnauthorizedError("Please look up your policy again.")
    return policy


@router.get("/claims")
def list_my_claims(policy_no: PolicyNo, connection: Connection) -> list[dict[str, Any]]:
    """The signed-in policy's claims, newest first."""
    result = []
    for record in repository.list_claims(connection, policy_no):
        garage = get_garage(connection, record.garage_id) if record.garage_id else None
        result.append(views.customer_claim_summary(record, garage))
    return result


@router.get("/policy-health")
def read_policy_health(policy_no: PolicyNo, connection: Connection) -> dict[str, Any]:
    """Cover used and left this policy year, the bonus at stake, zero-dep claims and renewal."""
    policy = _load_policy(connection, policy_no)
    claims = repository.list_claims(connection, policy_no)
    health = policy_health.policy_health(policy.terms, claims, now_ist().date())
    return asdict(health) | {
        "start_date": health.start_date.isoformat(),
        "end_date": health.end_date.isoformat(),
    }


@router.post("/estimate-preview")
def preview_estimate(
    body: EstimatePreviewIn, policy_no: PolicyNo, connection: Connection
) -> dict[str, Any]:
    """Live payout breakdown while the customer types the estimate. Nothing is saved."""
    policy = _load_policy(connection, policy_no)
    if body.incident_date < policy.terms.first_registration_date:
        raise InvalidInputError("The incident date is before the car was first registered.")
    claim = ClaimInput(
        claim_id="PREVIEW",
        claim_type=body.claim_type,
        incident_date=body.incident_date,
        reported_at=now_ist(),
        declarations=NO_EXCLUSION,
        documents_submitted=frozenset(),
        estimate=tuple(line.to_engine() for line in body.estimate),
    )
    payout = compute_payout(
        claim, policy.terms, repository.list_prior_claims(connection, policy_no)
    )
    stake = ncb_at_stake_inr(policy.terms)
    # No lines yet: the payout isn't ₹0, it's unknown, so there's nothing to weigh the NCB against.
    pending = not body.estimate and body.claim_type != ClaimType.THEFT
    return {
        "payout": asdict(payout),
        "payout_pending": pending,
        "ncb_at_stake_inr": stake,
        "ncb_advisory": not pending and stake > 0 and payout.payout_inr < stake,
        "policy_active": policy.terms.start_date <= body.incident_date <= policy.terms.end_date,
    }


@router.post("/claims", status_code=status.HTTP_201_CREATED)
async def file_my_claim(
    policy_no: PolicyNo,
    connection: Connection,
    settings: AppSettings,
    claim: Annotated[str, Form(description="The claim as JSON (CustomerClaimIn).")],
    files: Annotated[list[UploadFile] | None, File()] = None,
) -> dict[str, Any]:
    """File a claim with its damage photos in one step, so nothing is half-saved."""
    try:
        body = CustomerClaimIn.model_validate(json.loads(claim))
    except (ValidationError, json.JSONDecodeError) as error:
        detail = error.errors() if isinstance(error, ValidationError) else [{"msg": str(error)}]
        raise RequestValidationError(detail) from error
    photos = await _read_photos(files or [], settings.max_photo_bytes)
    draft = build_draft(body, policy_no=policy_no, ncb_acknowledged=body.ncb_acknowledged)

    def save() -> dict[str, Any]:
        with transaction(connection):
            filed = file_claim(connection, draft, actor="customer", now=now_ist(), photos=photos)
        record = customer_service.get_customer_claim(connection, policy_no, filed.claim_id)
        return views.customer_claim_detail(connection, record)

    return await run_in_threadpool(save)


@router.get("/claims/{claim_id}")
def read_my_claim(claim_id: str, policy_no: PolicyNo, connection: Connection) -> dict[str, Any]:
    record = customer_service.get_customer_claim(connection, policy_no, claim_id)
    return views.customer_claim_detail(connection, record)


@router.post("/claims/{claim_id}/photos")
async def upload_photos(
    claim_id: str,
    policy_no: PolicyNo,
    connection: Connection,
    settings: AppSettings,
    files: Annotated[list[UploadFile], File()],
) -> dict[str, Any]:
    """Add damage photos later. They count as the PHOTOS document."""
    if not files:
        raise InvalidInputError("Choose at least one photo.")
    photos = await _read_photos(files, settings.max_photo_bytes)

    def save() -> dict[str, Any]:
        with transaction(connection):
            customer_service.add_photos(connection, policy_no, claim_id, photos, now_ist())
        return read_my_claim(claim_id, policy_no, connection)

    return await run_in_threadpool(save)


@router.post("/claims/{claim_id}/documents")
def add_documents(
    claim_id: str, body: DocumentsIn, policy_no: PolicyNo, connection: Connection
) -> dict[str, Any]:
    """Tell us you now have more documents (RC, licence, estimate, FIR, keys)."""
    if not body.documents:
        raise InvalidInputError("Upload photos with the photo button instead.")
    with transaction(connection):
        customer_service.add_documents(connection, policy_no, claim_id, body.documents, now_ist())
    return read_my_claim(claim_id, policy_no, connection)


@router.post("/claims/{claim_id}/ncb-decision")
def decide_ncb(
    claim_id: str, body: NcbDecisionIn, policy_no: PolicyNo, connection: Connection
) -> dict[str, Any]:
    """Claim anyway (proceed) or keep the no-claim bonus (withdraw)."""
    with transaction(connection):
        customer_service.decide_ncb(connection, policy_no, claim_id, body.choice, now_ist())
    return read_my_claim(claim_id, policy_no, connection)


@router.post("/claims/{claim_id}/withdraw")
def withdraw(claim_id: str, policy_no: PolicyNo, connection: Connection) -> dict[str, Any]:
    with transaction(connection):
        customer_service.withdraw_claim(connection, policy_no, claim_id, now_ist())
    return read_my_claim(claim_id, policy_no, connection)


@router.post("/claims/{claim_id}/take-back")
def take_back_claim(claim_id: str, policy_no: PolicyNo, connection: Connection) -> dict[str, Any]:
    """Withdraw a just-filed claim and return its answers, to edit and send again."""
    with transaction(connection):
        record = customer_service.take_back_claim(connection, policy_no, claim_id, now_ist())
    return {
        "claim": read_my_claim(claim_id, policy_no, connection),
        "draft": take_back.draft_view(record),
    }


@router.put("/claims/{claim_id}/rating")
def rate_claim(
    claim_id: str, body: RatingIn, policy_no: PolicyNo, connection: Connection
) -> dict[str, Any]:
    """Rate how a settled or declined claim was handled, or change the rating given."""
    with transaction(connection):
        record = customer_service.get_customer_claim(connection, policy_no, claim_id)
        ratings.save_rating(connection, record, ratings.Rating(body.score, body.comment, now_ist()))
    return read_my_claim(claim_id, policy_no, connection)


@router.get("/claims/{claim_id}/photos/{photo_id}")
def read_photo(
    claim_id: str, photo_id: int, policy_no: PolicyNo, connection: Connection
) -> Response:
    customer_service.get_customer_claim(connection, policy_no, claim_id)
    photo = activity.read_photo(connection, claim_id, photo_id)
    if photo is None:
        raise NotFoundError("Photo not found.")
    media_type, content = photo
    return Response(
        content, media_type=media_type, headers={"Cache-Control": "private, max-age=3600"}
    )
