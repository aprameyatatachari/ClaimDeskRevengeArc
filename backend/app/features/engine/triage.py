"""Triage rules R1 to R8 (B3): the first matching rule wins.

Every rule is evaluated in order and recorded in a trace, so ops can see not only
which rule fired but why the rules before it did not.
"""

from __future__ import annotations

from collections.abc import Callable, Sequence
from dataclasses import dataclass

from app.features.engine.dates import is_within
from app.features.engine.flags import compute_flags
from app.features.engine.formatting import format_inr
from app.features.engine.models import (
    EXCLUDED_CAUSES,
    FAST_TRACK_LIMIT_INR,
    REQUIRED_DOCUMENTS,
    Assessment,
    ClaimInput,
    ClaimStatus,
    ClaimType,
    Flag,
    Garage,
    PayoutBreakdown,
    Policy,
    PriorClaim,
    RuleCheck,
    Template,
)
from app.features.engine.payout import compute_payout, ncb_at_stake_inr

STATUS_TEMPLATES: dict[ClaimStatus, Template] = {
    ClaimStatus.DOCS_PENDING: Template.DOCS_MISSING,
    ClaimStatus.AWAITING_GARAGE_QUOTE: Template.GARAGE_QUOTE_PENDING,
    ClaimStatus.FAST_TRACK_APPROVED: Template.APPROVED,
    ClaimStatus.CUSTOMER_CONFIRMATION_PENDING: Template.NCB_ADVISORY,
}

SENIOR_REVIEW_FLAGS = (Flag.TOTAL_LOSS_CANDIDATE, Flag.HIGH_VALUE)
MANUAL_REVIEW_FLAGS = (Flag.EARLY_CLAIM, Flag.LATE_INTIMATION, Flag.DUPLICATE_SUSPECTED)


@dataclass(frozen=True)
class TriageOptions:
    """Switches for re-triage after the first decision.

    Attributes:
        skip_ncb_advisory: the customer already chose to claim despite losing NCB
            (Part D4.1), so R6 must not ask again.
        acknowledge: send ACK. True for a new claim, False when re-triaging.
    """

    skip_ncb_advisory: bool = False
    acknowledge: bool = True


@dataclass(frozen=True)
class _Context:
    claim: ClaimInput
    policy: Policy
    garage: Garage | None
    payout: PayoutBreakdown
    flags: list[Flag]
    missing_documents: tuple[str, ...]
    ncb_at_stake: int
    options: TriageOptions


@dataclass(frozen=True)
class _Outcome:
    status: ClaimStatus
    reason: str
    rule_flag: Flag | None = None
    zero_payout: bool = False


_Rule = Callable[[_Context], tuple[_Outcome | None, str]]


def awaits_garage_quote(claim: ClaimInput, garage: Garage | None) -> bool:
    """A cashless repair filed with no estimate lines: the partner garage quotes it.

    At a network garage the insurer and the garage settle directly, so the customer is
    never asked for an estimate. A claim that already has lines follows the usual rules.
    """
    return (
        garage is not None
        and garage.network
        and claim.claim_type != ClaimType.THEFT
        and not claim.estimate
    )


def find_missing_documents(claim: ClaimInput, garage: Garage | None) -> tuple[str, ...]:
    """Required documents the customer hasn't submitted (B1).

    The repair estimate isn't the customer's to send when the partner garage quotes it.
    """
    required = REQUIRED_DOCUMENTS[claim.claim_type]
    if awaits_garage_quote(claim, garage):
        required = tuple(doc for doc in required if doc != "REPAIR_ESTIMATE")
    return tuple(doc for doc in required if doc not in claim.documents_submitted)


def find_exclusions(claim: ClaimInput) -> list[str]:
    """Plain-language list of the M-6 exclusions that apply."""
    declarations = claim.declarations
    reasons: list[str] = []
    if not declarations.driver_had_valid_licence:
        reasons.append("the driver had no valid licence")
    if declarations.alcohol_involved:
        reasons.append("alcohol or drugs were involved")
    if declarations.commercial_use:
        reasons.append("the car was used commercially")
    if declarations.cause.strip().lower() in EXCLUDED_CAUSES:
        reasons.append(f"the cause was {declarations.cause.replace('_', ' ')}")
    return reasons


def _r1_policy_inactive(ctx: _Context) -> tuple[_Outcome | None, str]:
    policy = ctx.policy
    period = f"{policy.start_date:%d %b %Y} to {policy.end_date:%d %b %Y}"
    if is_within(ctx.claim.incident_date, policy.start_date, policy.end_date):
        return None, f"Incident date is inside the policy period ({period})."
    reason = (
        f"Incident on {ctx.claim.incident_date:%d %b %Y} is outside the policy period ({period})."
    )
    return _Outcome(ClaimStatus.REJECT_RECOMMENDED, reason, Flag.POLICY_INACTIVE, True), reason


def _r2_exclusion(ctx: _Context) -> tuple[_Outcome | None, str]:
    exclusions = find_exclusions(ctx.claim)
    if not exclusions:
        return None, "No exclusion applies."
    reason = "Exclusion applies (M-6): " + "; ".join(exclusions) + "."
    return _Outcome(ClaimStatus.REJECT_RECOMMENDED, reason, Flag.EXCLUSION, True), reason


def _r3_documents(ctx: _Context) -> tuple[_Outcome | None, str]:
    if not ctx.missing_documents:
        return None, "All required documents are in."
    reason = "Missing documents: " + ", ".join(ctx.missing_documents) + "."
    return _Outcome(ClaimStatus.DOCS_PENDING, reason), reason


def _r3b_garage_quote(ctx: _Context) -> tuple[_Outcome | None, str]:
    if not awaits_garage_quote(ctx.claim, ctx.garage):
        return None, "An estimate is in, or the garage isn't a cashless partner."
    reason = "Cashless repair with no estimate yet: waiting for the partner garage's quotation."
    return _Outcome(ClaimStatus.AWAITING_GARAGE_QUOTE, reason), reason


def _r4_senior_review(ctx: _Context) -> tuple[_Outcome | None, str]:
    triggers: list[str] = []
    if ctx.claim.claim_type == ClaimType.THEFT:
        triggers.append("theft")
    triggers += [flag.value for flag in SENIOR_REVIEW_FLAGS if flag in ctx.flags]
    if not triggers:
        return None, "Not theft, not a total-loss candidate, not high value."
    reason = "Senior review needed: " + ", ".join(triggers) + "."
    return _Outcome(ClaimStatus.SENIOR_REVIEW, reason), reason


def _r5_manual_review(ctx: _Context) -> tuple[_Outcome | None, str]:
    triggers = [flag.value for flag in MANUAL_REVIEW_FLAGS if flag in ctx.flags]
    if not triggers:
        return None, "Not early, not late, no duplicate."
    reason = "Manual review needed: " + ", ".join(triggers) + "."
    return _Outcome(ClaimStatus.MANUAL_REVIEW, reason), reason


def _r6_ncb_advisory(ctx: _Context) -> tuple[_Outcome | None, str]:
    payout, stake = ctx.payout.payout_inr, ctx.ncb_at_stake
    if ctx.options.skip_ncb_advisory:
        return None, "The customer already chose to claim despite the NCB loss."
    if stake > 0 and payout < stake:
        reason = (
            f"Payout {format_inr(payout)} is less than the NCB at stake {format_inr(stake)}; "
            "the customer decides."
        )
        return _Outcome(
            ClaimStatus.CUSTOMER_CONFIRMATION_PENDING, reason, Flag.NCB_ADVISORY
        ), reason
    return None, f"Payout {format_inr(payout)} vs NCB at stake {format_inr(stake)}: claiming pays."


def _r7_fast_track(ctx: _Context) -> tuple[_Outcome | None, str]:
    payout = ctx.payout.payout_inr
    network = ctx.garage is not None and ctx.garage.network
    garage_text = "network garage" if network else "not a network garage"
    if 0 < payout <= FAST_TRACK_LIMIT_INR and network:
        limit = format_inr(FAST_TRACK_LIMIT_INR)
        reason = f"Payout {format_inr(payout)} <= {limit}, {garage_text}: fast track."
        return _Outcome(ClaimStatus.FAST_TRACK_APPROVED, reason), reason
    return None, f"Payout {format_inr(payout)}, {garage_text}: not eligible for fast track."


def _r8_default(ctx: _Context) -> tuple[_Outcome | None, str]:
    reason = "No earlier rule matched: a reviewer checks the claim."
    return _Outcome(ClaimStatus.MANUAL_REVIEW, reason), reason


RULES: tuple[tuple[str, _Rule], ...] = (
    ("R1", _r1_policy_inactive),
    ("R2", _r2_exclusion),
    ("R3", _r3_documents),
    ("R3b", _r3b_garage_quote),
    ("R4", _r4_senior_review),
    ("R5", _r5_manual_review),
    ("R6", _r6_ncb_advisory),
    ("R7", _r7_fast_track),
    ("R8", _r8_default),
)


def assess_claim(
    claim: ClaimInput,
    policy: Policy,
    garage: Garage | None,
    prior_claims: Sequence[PriorClaim],
    options: TriageOptions | None = None,
) -> Assessment:
    """Run the full Level 2 playbook on one claim and explain the result.

    Args:
        claim: the claim being triaged.
        policy: the claim's policy.
        garage: the chosen garage, or None (allowed for theft only).
        prior_claims: other claims on the same policy. The claim itself is ignored.
        options: switches for re-triage; defaults to a brand-new claim.

    Returns:
        The decision, flags, payout breakdown, notifications and rule trace.
    """
    opts = options or TriageOptions()
    others = [prior for prior in prior_claims if prior.claim_id != claim.claim_id]
    payout = compute_payout(claim, policy, others)
    ctx = _Context(
        claim=claim,
        policy=policy,
        garage=garage,
        payout=payout,
        flags=compute_flags(claim, policy, others, payout),
        missing_documents=find_missing_documents(claim, garage),
        ncb_at_stake=ncb_at_stake_inr(policy),
        options=opts,
    )

    trace: list[RuleCheck] = []
    outcome: _Outcome | None = None
    matched_rule = "R8"
    for name, rule in RULES:
        result, explanation = rule(ctx)
        trace.append(RuleCheck(rule=name, matched=result is not None, reason=explanation))
        if result is not None:
            outcome, matched_rule = result, name
            break
    assert outcome is not None, "R8 always matches"

    flags = [*ctx.flags, outcome.rule_flag] if outcome.rule_flag else ctx.flags
    notifications = [Template.ACK] if opts.acknowledge else []
    if outcome.status in STATUS_TEMPLATES:
        notifications.append(STATUS_TEMPLATES[outcome.status])

    return Assessment(
        status=outcome.status,
        flags=tuple(flag.value for flag in flags),
        estimated_payable_inr=0 if outcome.zero_payout else payout.payout_inr,
        missing_documents=ctx.missing_documents,
        notifications=tuple(notifications),
        matched_rule=matched_rule,
        reason=f"{matched_rule}: {outcome.reason}",
        ncb_at_stake_inr=ctx.ncb_at_stake,
        payout=payout,
        rule_trace=tuple(trace),
    )
