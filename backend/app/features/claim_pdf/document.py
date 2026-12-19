"""Lay out one claim as an A4 PDF, from the same public view the claim page shows."""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from datetime import date, datetime
from pathlib import Path
from typing import Any

from fpdf import FPDF
from fpdf.enums import XPos, YPos
from fpdf.fonts import FontFace

from app.features.claims.messages import DOCUMENT_NAMES
from app.features.engine import format_inr

FONT_FOLDER = Path(__file__).parent / "fonts"
FONT = "Inter"
MARGIN_MM = 18
LABEL_WIDTH_MM = 45
BODY_PT = 10
SMALL_PT = 8.5
INK = (16, 35, 49)
GRAPHITE = (77, 92, 102)
RULE = (193, 201, 203)
UNSHOWN_TEXT_NOTE = (
    "Some of your description can't be shown in this file. The full text is on your claim page."
)
CLAIM_TYPE_NAMES = {
    "accident": "Accident damage",
    "theft": "Theft",
    "flood": "Flood or water damage",
    "glass": "Broken glass",
}


class ClaimDocument(FPDF):
    """An A4 page with the claim reference and page number at the foot of every page."""

    def __init__(self, claim_id: str, generated_at: datetime) -> None:
        super().__init__(format="A4")
        self._foot = f"Claim {claim_id} · made on {_date_time(generated_at)}"
        self.add_font(FONT, "", FONT_FOLDER / "Inter-Regular.ttf")
        self.add_font(FONT, "B", FONT_FOLDER / "Inter-SemiBold.ttf")
        self.set_margins(MARGIN_MM, MARGIN_MM)
        self.set_auto_page_break(True, margin=MARGIN_MM + 4)
        self.set_title(f"ClaimDesk claim {claim_id}")
        self.set_creation_date(generated_at)
        self.add_page()

    def footer(self) -> None:
        self.set_y(-MARGIN_MM)
        self.set_font(FONT, "", SMALL_PT)
        self.set_text_color(*GRAPHITE)
        self.cell(0, 5, self._foot)
        self.set_x(MARGIN_MM)
        self.cell(0, 5, f"Page {self.page_no()} of {{nb}}", align="R")

    def can_show(self, text: str) -> bool:
        """False when the text has characters the PDF's font can't draw, such as Hindi."""
        glyphs = self.fonts[FONT.lower()].cmap  # type: ignore[union-attr]
        return all(character.isspace() or ord(character) in glyphs for character in text)

    def line_of_text(
        self, text: str, *, size: float = BODY_PT, style: str = "", muted: bool = False
    ) -> None:
        """Write a wrapped paragraph and move to the next line."""
        self.set_font(FONT, style, size)
        self.set_text_color(*(GRAPHITE if muted else INK))
        self.multi_cell(0, size * 0.52, text, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    def section(self, title: str) -> None:
        """Start a section with a rule above its title."""
        self.ln(5)
        self.set_draw_color(*RULE)
        self.line(MARGIN_MM, self.get_y(), self.w - MARGIN_MM, self.get_y())
        self.ln(3)
        self.line_of_text(title, size=12, style="B")
        self.ln(1.5)

    def facts(self, rows: Iterable[tuple[str, str]]) -> None:
        """Label and value pairs in two aligned columns."""
        for label, text in rows:
            self.set_font(FONT, "", BODY_PT)
            self.set_text_color(*GRAPHITE)
            self.cell(LABEL_WIDTH_MM, 5.5, label)
            self.set_text_color(*INK)
            self.multi_cell(0, 5.5, text, align="L", new_x=XPos.LMARGIN, new_y=YPos.NEXT)


def _date(text: str) -> str:
    day = date.fromisoformat(text[:10])
    return f"{day.day} {day:%b %Y}"


def _date_time(moment: datetime) -> str:
    return f"{moment.day} {moment:%b %Y, %H:%M}"


def _percent_off(percent: int) -> str:
    return f"-{percent}%" if percent else "none"


def _sum_rows(payout: dict[str, Any]) -> list[tuple[str, str]]:
    rows = [("Less deductible", f"-{format_inr(payout['deductible_inr'])}")]
    if payout["capped_at_idv"]:
        rows.append(("Capped at your cover (IDV)", format_inr(payout["idv_inr"])))
    return [*rows, ("Estimated payout", format_inr(payout["payout_inr"]))]


def _payout_table(pdf: ClaimDocument, payout: dict[str, Any]) -> None:
    pdf.set_font(FONT, "", BODY_PT)
    pdf.set_text_color(*INK)
    pdf.set_draw_color(*RULE)
    rows: list[Sequence[str]] = [("Item", "Estimate", "Depreciation", "We count")]
    rows += [
        (
            line["item"],
            format_inr(line["amount_inr"]),
            _percent_off(line["depreciation_percent"]),
            format_inr(round(line["after_depreciation_inr"])),
        )
        for line in payout["lines"]
    ]
    with pdf.table(
        rows,
        borders_layout="HORIZONTAL_LINES",
        col_widths=(46, 18, 18, 18),
        headings_style=FontFace(emphasis="BOLD", color=INK),
        line_height=6.5,
        text_align=("LEFT", "RIGHT", "RIGHT", "RIGHT"),
    ):
        pass


def _write_payout(pdf: ClaimDocument, claim: dict[str, Any]) -> None:
    pdf.section("Payout")
    payout = claim["payout"]
    if claim["payout_pending"]:
        pdf.line_of_text("Not known yet: we're waiting for the repair quotation.")
        return
    if payout is None:
        pdf.line_of_text("There is no payout figure to show for this claim at the moment.")
        return
    if payout["lines"]:
        _payout_table(pdf, payout)
        pdf.ln(2)
    pdf.facts(_sum_rows(payout))
    if claim["approved_amount_inr"] is not None:
        pdf.ln(1)
        approved = format_inr(claim["approved_amount_inr"])
        pdf.line_of_text(f"Approved payout: {approved}", size=12, style="B")
    else:
        pdf.line_of_text("An estimate. The amount is confirmed after review.", muted=True)


def _write_documents(pdf: ClaimDocument, claim: dict[str, Any]) -> None:
    pdf.section("Documents")
    missing = claim["documents"]["missing"]
    for document in claim["documents"]["required"]:
        name = DOCUMENT_NAMES.get(document, document)
        state = "Still needed" if document in missing else "Received"
        pdf.line_of_text(f"{name[0].upper()}{name[1:]}: {state}")
    count = len(claim["photos"])
    pdf.line_of_text(f"{count} photo{'' if count == 1 else 's'} uploaded.", muted=True)


def build_claim_pdf(claim: dict[str, Any], policy: dict[str, Any], generated_at: datetime) -> bytes:
    """Build the PDF for one claim.

    Args:
        claim: the customer's view of the claim (``views.customer_claim_detail``), so the file
            can never hold anything the claim page wouldn't show them.
        policy: the policy as ``views.policy_view`` returns it.
        generated_at: printed at the foot of each page.
    """
    pdf = ClaimDocument(claim["claim_id"], generated_at)
    claim_type = CLAIM_TYPE_NAMES.get(claim["claim_type"], claim["claim_type"])
    pdf.line_of_text("ClaimDesk", style="B")
    pdf.ln(4)
    pdf.line_of_text(f"{claim_type}, claim {claim['claim_id']}", size=19, style="B")
    pdf.ln(1)
    pdf.line_of_text(f"Status: {claim['status_label']}", size=12, style="B")

    pdf.section("What happens next")
    pdf.line_of_text(claim["next_action"]["title"], style="B")
    pdf.line_of_text(claim["next_action"]["detail"])

    garage = claim["garage"]
    vehicle = policy["vehicle"]
    pdf.section("The claim")
    pdf.facts(
        [
            ("Vehicle", f"{vehicle['make_model']}, {vehicle['reg_no']}"),
            ("Policy", policy["policy_no"]),
            ("Incident date", _date(claim["incident_date"])),
            ("Filed on", _date(claim["reported_at"])),
            ("Garage", f"{garage['name']}, {garage['city']}" if garage else "None"),
            ("What you told us", claim["description"] or "No description given"),
        ]
    )
    if not pdf.can_show(claim["description"]):
        pdf.line_of_text(UNSHOWN_TEXT_NOTE, size=SMALL_PT, muted=True)
    _write_payout(pdf, claim)
    _write_documents(pdf, claim)

    pdf.section("What has happened so far")
    pdf.facts((_date(entry["at"]), entry["message"]) for entry in claim["timeline"])
    return bytes(pdf.output())
