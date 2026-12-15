"""The policy rules document, split into its parts, so agents can quote real clauses."""

from __future__ import annotations

import re
from functools import lru_cache
from pathlib import Path

from app.config.settings import BACKEND_ROOT

RULES_PATH = BACKEND_ROOT.parent / "docs" / "RULES.md"
PART_HEADING = re.compile(r"^## \*\*Part ([A-D])\b", re.MULTILINE)
RULE_PARTS = {
    "A": "Policy rules: cover, IDV, deductible, depreciation, zero-dep, exclusions, NCB (M-1..M-9)",
    "B": "Claims ops playbook: documents, flags, triage R1..R8, notifications, SLA",
    "D": "Clarifications that close gaps in Parts A to C (D1..D6)",
}


def _clean(text: str) -> str:
    # The document is exported from a word processor, which escapes markdown characters.
    return text.replace("\\_", "_").replace("\\-", "-").replace("\\$", "$").strip()


@lru_cache(maxsize=1)
def _parts(path: Path = RULES_PATH) -> dict[str, str]:
    text = path.read_text(encoding="utf-8")
    matches = list(PART_HEADING.finditer(text))
    sections: dict[str, str] = {}
    for index, match in enumerate(matches):
        end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
        sections[match.group(1)] = _clean(text[match.start() : end])
    return sections


def rules_part(part: str) -> str:
    """The text of one part of the rules (A, B or D).

    Raises:
        KeyError: the part isn't one agents may read.
        FileNotFoundError: the rules document is missing from this install.
    """
    key = part.strip().upper()
    if key not in RULE_PARTS:
        raise KeyError(part)
    return _parts()[key]
