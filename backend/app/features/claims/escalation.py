"""Why a claim was escalated to senior review.

Ops can't approve or reject, so escalating is how they hand a claim up. The tag says
what the senior reviewer is being asked to look at, so the senior queue can be read
at a glance.
"""

from __future__ import annotations

from enum import StrEnum


class EscalationTag(StrEnum):
    READY_TO_APPROVE = "READY_TO_APPROVE"
    RECOMMEND_REJECTION = "RECOMMEND_REJECTION"
    HIGH_VALUE = "HIGH_VALUE"
    SUSPECTED_FRAUD = "SUSPECTED_FRAUD"
    COVERAGE_QUESTION = "COVERAGE_QUESTION"
    OTHER = "OTHER"


ESCALATION_LABELS: dict[EscalationTag, str] = {
    EscalationTag.READY_TO_APPROVE: "Checked and ready to approve",
    EscalationTag.RECOMMEND_REJECTION: "Recommend rejection",
    EscalationTag.HIGH_VALUE: "High value or total loss",
    EscalationTag.SUSPECTED_FRAUD: "Suspected fraud",
    EscalationTag.COVERAGE_QUESTION: "Policy or coverage question",
    EscalationTag.OTHER: "Other (explained in the note)",
}
