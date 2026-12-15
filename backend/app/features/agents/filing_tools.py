"""The filing assistant's tools, bound to the signed-in customer's policy."""

from __future__ import annotations

import sqlite3
from dataclasses import asdict
from datetime import datetime
from typing import Any

from pydantic import ValidationError

from app.features.agents.loop import Tool, ToolInputError
from app.features.claims import repository, views
from app.features.claims.drafts import build_draft
from app.features.claims.messages import DOCUMENT_NAMES
from app.features.claims.schemas import CustomerClaimIn, EstimatePreviewIn
from app.features.claims.triage_service import file_claim
from app.features.engine import (
    PART_TYPES,
    REQUIRED_DOCUMENTS,
    ClaimInput,
    ClaimType,
    Declarations,
    compute_payout,
    ncb_at_stake_inr,
)
from app.features.reference.repository import PolicyRecord, list_active_garages, list_garages
from app.shared.database import transaction

ACTOR = "customer"
ESTIMATE_DOCUMENT = "REPAIR_ESTIMATE"
NO_EXCLUSION = Declarations(True, False, False, "collision")
PAYOUT_AFTER_ESTIMATE = "The payout will be confirmed once the repair estimate is provided."
CASHLESS_FILED = (
    "We have filed your claim and your payout status will be updated once we have the "
    "quotation from our partner garage."
)
CASHLESS_ESTIMATE = (
    "This is a cashless partner garage: it sends its quotation to us directly and we "
    "settle with it, so the customer needs no repair estimate. " + CASHLESS_FILED
)


def _required_text(arguments: dict[str, Any], name: str) -> str:
    value = arguments.get(name)
    if not isinstance(value, str) or not value.strip():
        raise ToolInputError(f"Give {name} as text.")
    return value.strip()


def _validation_message(error: ValidationError) -> str:
    problems = [
        f"{'.'.join(str(part) for part in issue['loc'])}: {issue['msg']}"
        for issue in error.errors()
    ]
    return "The claim isn't valid yet: " + "; ".join(problems)


class FilingTools:
    """The assistant's tools, bound to one signed-in policy."""

    def __init__(self, connection: sqlite3.Connection, policy: PolicyRecord, now: datetime):
        self._connection = connection
        self._policy = policy
        self._now = now
        self.filed_claim_id: str | None = None

    def get_my_policy(self, _: dict[str, Any]) -> dict[str, Any]:
        return views.policy_view(self._policy) | {
            "ncb_at_stake_inr": ncb_at_stake_inr(self._policy.terms)
        }

    def list_garages(self, arguments: dict[str, Any]) -> dict[str, Any]:
        city = str(arguments.get("city") or self._policy.city).strip().lower()
        garages = [
            {"garage_id": g.garage_id, "name": g.name, "city": g.city, "cashless": g.network}
            for g in list_active_garages(self._connection)
            if g.city.lower() == city
        ]
        return {"city": city, "garages": garages}

    def get_required_documents(self, arguments: dict[str, Any]) -> dict[str, Any]:
        try:
            claim_type = ClaimType(_required_text(arguments, "claim_type").lower())
        except ValueError as error:
            raise ToolInputError("claim_type must be accident, theft, flood or glass.") from error
        return {
            "claim_type": claim_type.value,
            "required_documents": [
                {"code": doc, "name": DOCUMENT_NAMES.get(doc, doc)}
                for doc in REQUIRED_DOCUMENTS[claim_type]
            ],
        }

    def _is_cashless(self, garage_id: object) -> bool:
        garages = {garage.garage_id: garage for garage in list_garages(self._connection)}
        garage = garages.get(str(garage_id or "").strip().upper())
        return garage is not None and garage.network

    def estimate_payout(self, arguments: dict[str, Any]) -> dict[str, Any]:
        try:
            body = EstimatePreviewIn.model_validate(arguments)
        except ValidationError as error:
            raise ToolInputError(_validation_message(error)) from error
        terms = self._policy.terms
        if body.incident_date > self._now.date():
            raise ToolInputError("The incident date can't be in the future.")
        if body.incident_date < terms.first_registration_date:
            raise ToolInputError("The incident date is before the car was first registered.")
        if not body.estimate:
            # Without estimate lines the engine would say ₹0, which isn't the real payout.
            cashless = self._is_cashless(arguments.get("garage_id"))
            return {
                "payout_pending": True,
                "cashless": cashless,
                "claiming_costs_more_than_ncb": False,
                "note": CASHLESS_ESTIMATE if cashless else PAYOUT_AFTER_ESTIMATE,
            }
        claim = ClaimInput(
            claim_id="PREVIEW",
            claim_type=body.claim_type,
            incident_date=body.incident_date,
            reported_at=self._now,
            declarations=NO_EXCLUSION,
            documents_submitted=frozenset(),
            estimate=tuple(line.to_engine() for line in body.estimate),
        )
        prior = repository.list_prior_claims(self._connection, terms.policy_no)
        payout = compute_payout(claim, terms, prior)
        stake = ncb_at_stake_inr(terms)
        return {
            "payout_pending": False,
            "payout": asdict(payout),
            "ncb_at_stake_inr": stake,
            "claiming_costs_more_than_ncb": stake > 0 and payout.payout_inr < stake,
            "policy_active_on_incident_date": terms.start_date
            <= body.incident_date
            <= terms.end_date,
        }

    def _with_estimate_document(self, body: CustomerClaimIn) -> CustomerClaimIn:
        """Decide the estimate document from the facts, not from what the model ticked.

        Estimate lines mean the customer has an estimate. At a cashless garage the garage
        sends the quotation, so the customer never submits one.
        """
        documents = [doc for doc in body.documents_submitted if doc != ESTIMATE_DOCUMENT]
        if body.estimate and not self._is_cashless(body.garage_id):
            documents.append(ESTIMATE_DOCUMENT)
        return body.model_copy(update={"documents_submitted": documents})

    def file_claim(self, arguments: dict[str, Any]) -> dict[str, Any]:
        if self.filed_claim_id:
            raise ToolInputError(f"This chat already filed {self.filed_claim_id}.")
        if arguments.get("customer_confirmed") is not True:
            raise ToolInputError("Show the customer a summary and file only after they say yes.")
        body = self._with_estimate_document(_claim_body(arguments))
        draft = build_draft(
            body, policy_no=self._policy.terms.policy_no, ncb_acknowledged=body.ncb_acknowledged
        )
        with transaction(self._connection):
            filed = file_claim(self._connection, draft, actor=ACTOR, now=self._now)
        self.filed_claim_id = filed.claim_id
        record = repository.get_claim(self._connection, filed.claim_id)
        if record is None:
            raise LookupError(f"claim {filed.claim_id} vanished after filing")
        detail = views.customer_claim_detail(self._connection, record)
        summary = {
            key: detail[key]
            for key in (
                "claim_id",
                "status_label",
                "next_action",
                "payout_pending",
                "needs_ncb_decision",
            )
        }
        if not detail["payout_pending"]:
            summary["estimated_payable_inr"] = detail["estimated_payable_inr"]
        elif self._is_cashless(record.garage_id):
            summary["tell_the_customer"] = CASHLESS_FILED
        else:
            summary["tell_the_customer"] = PAYOUT_AFTER_ESTIMATE
        # Names, not codes, so the reply to the customer reads naturally.
        missing = detail["documents"]["missing"]
        return summary | {"still_needed": [DOCUMENT_NAMES.get(doc, doc) for doc in missing]}

    def tools(self) -> list[Tool]:
        estimate_lines = {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "item": {"type": "string"},
                    "part_type": {"type": "string", "enum": sorted(PART_TYPES)},
                    "amount_inr": {"type": "integer"},
                },
                "required": ["item", "part_type", "amount_inr"],
            },
        }
        claim_type = {"type": "string", "enum": [t.value for t in ClaimType]}
        return [
            Tool(
                "get_my_policy",
                "The customer's policy: car, dates, IDV, zero-dep and NCB at stake.",
                {"type": "object", "properties": {}},
                self.get_my_policy,
            ),
            Tool(
                "list_garages",
                "Garages in a city (the policy's city by default). cashless means network.",
                {
                    "type": "object",
                    "properties": {
                        # Nullable: models often send null for "the customer's own city".
                        "city": {
                            "type": ["string", "null"],
                            "description": "Leave out or null for the policy's city.",
                        }
                    },
                },
                self.list_garages,
            ),
            Tool(
                "get_required_documents",
                "Documents needed for a claim type.",
                {
                    "type": "object",
                    "properties": {"claim_type": claim_type},
                    "required": ["claim_type"],
                },
                self.get_required_documents,
            ),
            Tool(
                "estimate_payout",
                "Estimate the payout and whether claiming costs more than the NCB. With no "
                "estimate lines the payout is pending, never zero.",
                {
                    "type": "object",
                    "properties": {
                        "claim_type": claim_type,
                        "incident_date": {"type": "string", "description": "YYYY-MM-DD"},
                        "garage_id": {
                            "type": ["string", "null"],
                            "description": "The chosen garage, from list_garages.",
                        },
                        "estimate": estimate_lines,
                    },
                    "required": ["claim_type", "incident_date"],
                },
                self.estimate_payout,
            ),
            Tool(
                "file_claim",
                "File the claim. Only after the customer confirmed the summary.",
                _file_claim_schema(claim_type, estimate_lines),
                self.file_claim,
            ),
        ]


def _file_claim_schema(claim_type: dict[str, Any], estimate_lines: dict[str, Any]) -> Any:
    return {
        "type": "object",
        "properties": {
            "claim_type": claim_type,
            "incident_date": {"type": "string", "description": "YYYY-MM-DD"},
            "description": {"type": "string"},
            "cause": {"type": "string"},
            "garage_id": {"type": "string", "description": "From list_garages; omit for theft."},
            "driver_had_valid_licence": {"type": "boolean"},
            "alcohol_involved": {"type": "boolean"},
            "commercial_use": {"type": "boolean"},
            "documents_submitted": {
                "type": "array",
                "items": {"type": "string"},
                "description": (
                    "Document codes the customer says they have (not PHOTOS). The repair "
                    "estimate is worked out from the estimate lines."
                ),
            },
            "estimate": estimate_lines,
            "ncb_acknowledged": {"type": "boolean"},
            "customer_confirmed": {"type": "boolean"},
        },
        "required": [
            "claim_type",
            "incident_date",
            "description",
            "cause",
            "driver_had_valid_licence",
            "alcohol_involved",
            "commercial_use",
            "customer_confirmed",
        ],
    }


def _claim_body(arguments: dict[str, Any]) -> CustomerClaimIn:
    try:
        return CustomerClaimIn.model_validate(
            {
                "claim_type": arguments.get("claim_type"),
                "incident_date": arguments.get("incident_date"),
                "garage_id": arguments.get("garage_id"),
                "description": arguments.get("description") or "",
                "declarations": {
                    "driver_had_valid_licence": arguments.get("driver_had_valid_licence"),
                    "alcohol_involved": arguments.get("alcohol_involved"),
                    "commercial_use": arguments.get("commercial_use"),
                    "cause": arguments.get("cause") or "",
                },
                "documents_submitted": arguments.get("documents_submitted") or [],
                "estimate": arguments.get("estimate") or [],
                "ncb_acknowledged": arguments.get("ncb_acknowledged") is True,
            }
        )
    except ValidationError as error:
        raise ToolInputError(_validation_message(error)) from error
