"""The reviewer copilot's tools: read-only lookups, plus recording its one proposal."""

from __future__ import annotations

import sqlite3
from dataclasses import asdict
from datetime import datetime
from typing import Any

from app.features.agents.loop import Tool, ToolHandler, ToolInputError
from app.features.agents.rules_text import RULE_PARTS, rules_part
from app.features.claims import repository, views
from app.features.claims.ops_service import allowed_transitions
from app.features.claims.repository import ClaimRecord
from app.features.engine import (
    KNOWN_DOCUMENTS,
    ClaimStatus,
    compute_payout,
    ncb_at_stake_inr,
)
from app.features.reference.repository import PolicyRecord, get_policy

DECISION_TO_STATUS = {
    "APPROVE": ClaimStatus.APPROVED,
    "REJECT": ClaimStatus.REJECTED,
    "REQUEST_DOCUMENTS": ClaimStatus.DOCS_PENDING,
    "ESCALATE_TO_SENIOR": ClaimStatus.SENIOR_REVIEW,
    "RETURN_TO_MANUAL": ClaimStatus.MANUAL_REVIEW,
}
# Fields left out of get_claim: links and copies the model has no use for.
CLAIM_FIELDS_HIDDEN = ("photos", "notifications", "customer_view", "allowed_transitions")


def _require_claim(connection: sqlite3.Connection, claim_id: str) -> ClaimRecord:
    record = repository.get_claim(connection, claim_id.strip().upper())
    if record is None:
        raise ToolInputError(f"Claim {claim_id} was not found.")
    return record


def _require_policy(connection: sqlite3.Connection, policy_no: str) -> PolicyRecord:
    policy = get_policy(connection, policy_no.strip().upper())
    if policy is None:
        raise ToolInputError(f"Policy {policy_no} was not found.")
    return policy


def _text_argument(arguments: dict[str, Any], name: str) -> str:
    value = arguments.get(name)
    if not isinstance(value, str) or not value.strip():
        raise ToolInputError(f"Give {name} as text.")
    return value.strip()


def _string_list(arguments: dict[str, Any], name: str) -> list[str]:
    value = arguments.get(name) or []
    if not isinstance(value, list) or not all(isinstance(item, str) for item in value):
        raise ToolInputError(f"Give {name} as a list of strings.")
    return [item.strip() for item in value if item.strip()]


# The copilot must look at all of these before it may propose; a model on low effort
# otherwise tends to recommend from the claim alone.
REQUIRED_INVESTIGATION = ("get_policy", "get_claim_history", "calculate_payout", "check_flags")


class ReviewTools:
    """The copilot's tools for one claim. Reads only, except for recording its proposal."""

    def __init__(self, connection: sqlite3.Connection, record: ClaimRecord, now: datetime):
        self._connection = connection
        self._record = record
        self._now = now
        self.recommendation: dict[str, Any] | None = None
        self._looked_at: set[str] = set()

    def get_claim(self, arguments: dict[str, Any]) -> dict[str, Any]:
        record = _require_claim(self._connection, _text_argument(arguments, "claim_id"))
        detail = views.ops_claim_detail(self._connection, record, self._now)
        return {key: value for key, value in detail.items() if key not in CLAIM_FIELDS_HIDDEN}

    def get_policy(self, arguments: dict[str, Any]) -> dict[str, Any]:
        policy = _require_policy(self._connection, _text_argument(arguments, "policy_no"))
        return views.policy_view(policy) | {"ncb_at_stake_inr": ncb_at_stake_inr(policy.terms)}

    def get_claim_history(self, arguments: dict[str, Any]) -> dict[str, Any]:
        policy = _require_policy(self._connection, _text_argument(arguments, "policy_no"))
        claims = repository.list_claims(self._connection, policy.terms.policy_no)
        return {
            "policy_no": policy.terms.policy_no,
            "claims": [
                {
                    "claim_id": claim.claim_id,
                    "claim_type": claim.claim_type.value,
                    "incident_date": claim.incident_date.isoformat(),
                    "reported_at": claim.reported_at.isoformat(timespec="seconds"),
                    "status": claim.status.value,
                    "flags": list(claim.flags),
                    "estimated_payable_inr": claim.estimated_payable_inr,
                    "approved_amount_inr": claim.approved_amount_inr,
                    "description": claim.description,
                }
                for claim in claims
            ],
        }

    def calculate_payout(self, arguments: dict[str, Any]) -> dict[str, Any]:
        record = _require_claim(self._connection, _text_argument(arguments, "claim_id"))
        policy = _require_policy(self._connection, record.policy_no)
        prior = repository.list_prior_claims(self._connection, record.policy_no)
        payout = compute_payout(record.to_engine_input(), policy.terms, prior)
        stake = ncb_at_stake_inr(policy.terms)
        return {
            "claim_id": record.claim_id,
            "payout": asdict(payout),
            "ncb_at_stake_inr": stake,
            "claiming_costs_more_than_ncb": stake > 0 and payout.payout_inr < stake,
        }

    def check_flags(self, arguments: dict[str, Any]) -> dict[str, Any]:
        record = _require_claim(self._connection, _text_argument(arguments, "claim_id"))
        decision = record.decision
        return {
            "claim_id": record.claim_id,
            "status": record.status.value,
            "flags": list(record.flags),
            "missing_documents": list(record.missing_documents),
            "matched_rule": decision.get("matched_rule"),
            "reason": decision.get("reason"),
            "rule_trace": decision.get("rule_trace", []),
        }

    def get_rules(self, arguments: dict[str, Any]) -> dict[str, Any]:
        part = _text_argument(arguments, "part")
        try:
            return {"part": part.upper(), "text": rules_part(part)}
        except KeyError as error:
            raise ToolInputError(f"Choose one of {sorted(RULE_PARTS)}.") from error
        except FileNotFoundError as error:
            raise ToolInputError("The rules document isn't available on this server.") from error

    def submit_recommendation(self, arguments: dict[str, Any]) -> dict[str, Any]:
        if self.recommendation is not None:
            raise ToolInputError("You already submitted a recommendation for this review.")
        missing = [name for name in REQUIRED_INVESTIGATION if name not in self._looked_at]
        if missing:
            raise ToolInputError(f"Investigate first: call {', '.join(missing)}, then submit.")
        self.recommendation = _validated_recommendation(self._connection, self._record, arguments)
        return {"saved": True, "note": "A person will apply, edit or dismiss this."}

    def _recorded(self, name: str, handler: ToolHandler) -> ToolHandler:
        """Wrap ``handler`` so a successful call counts towards the investigation."""

        def run(arguments: dict[str, Any]) -> dict[str, Any]:
            result = handler(arguments)
            self._looked_at.add(name)
            return result

        return run

    def tools(self) -> list[Tool]:
        claim_id_param = {
            "type": "object",
            "properties": {"claim_id": {"type": "string", "description": "For example CL-0115."}},
            "required": ["claim_id"],
        }
        policy_param = {
            "type": "object",
            "properties": {"policy_no": {"type": "string", "description": "For example MP-1006."}},
            "required": ["policy_no"],
        }
        return [
            Tool(
                "get_claim",
                "The claim: policy, vehicle, declarations, documents, estimate, the engine's "
                "decision, SLA and audit history.",
                claim_id_param,
                self.get_claim,
            ),
            Tool(
                "get_policy",
                "Policy terms: dates, IDV, zero-dep, NCB and the NCB at stake.",
                policy_param,
                self._recorded("get_policy", self.get_policy),
            ),
            Tool(
                "get_claim_history",
                "Every claim on a policy with its status, dates and amounts.",
                policy_param,
                self._recorded("get_claim_history", self.get_claim_history),
            ),
            Tool(
                "calculate_payout",
                "Recalculate the payout line by line with the policy rules, plus the NCB at stake.",
                claim_id_param,
                self._recorded("calculate_payout", self.calculate_payout),
            ),
            Tool(
                "check_flags",
                "The claim's flags, missing documents and the triage rule trace (R1..R8).",
                claim_id_param,
                self._recorded("check_flags", self.check_flags),
            ),
            Tool(
                "get_rules",
                "Read one part of the rules document. "
                + "; ".join(f"{key}: {value}" for key, value in RULE_PARTS.items()),
                {
                    "type": "object",
                    "properties": {"part": {"type": "string", "enum": sorted(RULE_PARTS)}},
                    "required": ["part"],
                },
                self.get_rules,
            ),
            Tool(
                "submit_recommendation",
                "Record your recommended decision for a person to review. Call it once.",
                RECOMMENDATION_SCHEMA,
                self.submit_recommendation,
            ),
        ]


RECOMMENDATION_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "decision": {"type": "string", "enum": sorted(DECISION_TO_STATUS)},
        "approved_amount_inr": {
            "type": "integer",
            "description": "Required for APPROVE. Whole rupees, at most the IDV.",
        },
        "requested_documents": {
            "type": "array",
            "items": {"type": "string", "enum": sorted(KNOWN_DOCUMENTS)},
            "description": "Required for REQUEST_DOCUMENTS.",
        },
        "reasons": {
            "type": "array",
            "items": {"type": "string"},
            "description": "Short reasons, each grounded in a tool result.",
        },
        "clause_refs": {
            "type": "array",
            "items": {"type": "string"},
            "description": "Rule clause ids, for example M-6, R5, D3.2.",
        },
        "customer_message": {
            "type": "string",
            "description": "Draft message to the customer in plain English.",
        },
        "internal_note": {"type": "string", "description": "Note for the ops audit trail."},
    },
    "required": ["decision", "reasons", "clause_refs", "customer_message"],
}


def _validated_recommendation(
    connection: sqlite3.Connection, record: ClaimRecord, arguments: dict[str, Any]
) -> dict[str, Any]:
    decision = _text_argument(arguments, "decision").upper()
    status = DECISION_TO_STATUS.get(decision)
    if status is None:
        raise ToolInputError(f"decision must be one of {sorted(DECISION_TO_STATUS)}.")
    if status.value not in allowed_transitions(record.status):
        raise ToolInputError(f"{decision} isn't possible from {record.status.value}.")
    reasons = _string_list(arguments, "reasons")
    if not reasons:
        raise ToolInputError("Give at least one reason.")
    recommendation: dict[str, Any] = {
        "decision": decision,
        "status": status.value,
        "approved_amount_inr": None,
        "requested_documents": [],
        "reasons": reasons,
        "clause_refs": _string_list(arguments, "clause_refs"),
        "customer_message": _text_argument(arguments, "customer_message"),
        "internal_note": str(arguments.get("internal_note") or "").strip(),
    }
    if status == ClaimStatus.APPROVED:
        recommendation["approved_amount_inr"] = _approved_amount(connection, record, arguments)
    if status == ClaimStatus.DOCS_PENDING:
        documents = sorted({doc.upper() for doc in _string_list(arguments, "requested_documents")})
        unknown = [doc for doc in documents if doc not in KNOWN_DOCUMENTS]
        if not documents or unknown:
            raise ToolInputError(f"requested_documents must come from {sorted(KNOWN_DOCUMENTS)}.")
        recommendation["requested_documents"] = documents
    return recommendation


def _approved_amount(
    connection: sqlite3.Connection, record: ClaimRecord, arguments: dict[str, Any]
) -> int:
    amount = arguments.get("approved_amount_inr")
    if isinstance(amount, float) and amount.is_integer():
        amount = int(amount)
    if not isinstance(amount, int) or isinstance(amount, bool) or amount <= 0:
        raise ToolInputError("APPROVE needs approved_amount_inr as a whole number above 0.")
    policy = get_policy(connection, record.policy_no)
    if policy and amount > policy.terms.idv_inr:
        raise ToolInputError(f"The amount can't exceed the IDV of {policy.terms.idv_inr}.")
    return amount
