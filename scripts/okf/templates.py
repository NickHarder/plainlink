"""Note a gate document that lacks a field, a label, a section or a count its template asks for.

The gate skills write their documents from a template, and until now only each skill's own checklist
held a draft to it; `make gate` could not say that a field was left empty. These notes can, and they
stay notes: quick mode asks for less than the full template, and the owner reads a draft against
what its skill says, not against the gate.

    template   an Audit's finding section `### [AREA-NN] <title>` without one of its five labels
               (Severity, Location, Reproduction, Impact on the project, Mitigation), or
               `AUDIT.md` without its `Summary` or `How this changes the plan` section; a Decision
               without one of its five labels (Claim, Evidence, Alternative considered, Why
               rejected, How to reverse); `USERS.md` or `ARCHITECTURE.md` without one of the
               sections its skill lists; a count of metrics outside the rubric (one north star,
               three to four drivers, two to three guardrails); a phase of `PLAN.md` without
               Files, Tests, Verify or Effort; a row of `DELIVERABLES.md` whose status is not one
               of the four

A label is the bold lead of a line, `**Claim:**`, as the templates write it. A section is a heading
whose text starts with the words the skill names, in any case. A persona's or a use case's fields
are prose and not held: their sections are. A metric card's eight fields are prose too, with no
written form in `define-key-metrics`, and are not held: the rubric's counts are.
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from typing import Final

from okf.conformance import TYPE_KEY
from okf.documents import Document
from okf.findings import Note
from okf.markdown import PROSE, MarkdownLine, heading_of, markdown_lines
from okf.trace import DRIVER, GUARDRAIL, NORTH_STAR, Trace

NOTE_NAME: Final = "template"
AUDIT_TYPE: Final = "audit"
DECISION_TYPE: Final = "decision"
USERS_TYPE: Final = "users"
ARCHITECTURE_TYPE: Final = "architecture"
PLAN_TYPE: Final = "plan"
DELIVERABLES_TYPE: Final = "deliverables"
AUDIT_FILE: Final = "AUDIT.md"
PLAN_FILE: Final = "PLAN.md"
DELIVERABLES_FILE: Final = "DELIVERABLES.md"
# A finding of the audit opens a heading with its id in brackets: `### [SEC-01] <title>`.
FINDING_HEADING_PATTERN: Final = re.compile(r"^\[(?P<id>[A-Z]+-\d+)\]\s*(?P<title>.*)$")
FINDING_LABELS: Final = (
    "Severity",
    "Location",
    "Reproduction",
    "Impact on the project",
    "Mitigation",
)
AUDIT_SECTIONS: Final = ("Summary", "How this changes the plan")
DECISION_LABELS: Final = (
    "Claim",
    "Evidence",
    "Alternative considered",
    "Why rejected",
    "How to reverse",
)
USERS_SECTIONS: Final = (
    "The setting",
    "Primary persona",
    "Secondary personas",
    "Moments",
    "Use cases",
    "Considered and cut",
    "Traceability",
)
ARCHITECTURE_SECTIONS: Final = (
    "Summary",
    "Trust boundaries",
    "Data flow",
    "Verification design",
    "Failure behavior",
    "Speed against completeness",
    "Deviation register",
    "Traceability matrix",
    "Tracer bullet",
    "Cut order",
    "Not built",
)
# A phase of the plan is a heading that starts `Phase <n>`; each states these labels.
PHASE_HEADING_PATTERN: Final = re.compile(r"^Phase\s+(?P<number>\d+)\b", re.IGNORECASE)
PHASE_LABELS: Final = ("Files", "Tests", "Verify", "Effort")
# A deliverable's status, the second cell of its row, is one of these, or `Met differently: <why>`.
DELIVERABLE_STATUSES: Final = ("Not yet", "Met", "Owner to do")
MET_DIFFERENTLY: Final = "Met differently:"
TABLE_HEADER_SEPARATOR_PATTERN: Final = re.compile(r"^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?$")
STATUS_CELL: Final = 1
# A line that opens with a bold label, after a list mark at most: `- **Severity:** high`.
BOLD_LABEL_PATTERN: Final = re.compile(r"^\s*(?:[-*+]\s+|\d+[.)]\s+)?\*\*(?P<label>[^*]+?):?\*\*:?")
RUBRIC: Final = {NORTH_STAR: (1, 1), DRIVER: (3, 4), GUARDRAIL: (2, 3)}
RUBRIC_SAID: Final = {
    NORTH_STAR: "one north star",
    DRIVER: "three to four drivers",
    GUARDRAIL: "two to three guardrails",
}


def type_of(concept: Document) -> str:
    """Return the concept's type, lower-cased, or nothing."""
    return concept.text_field(TYPE_KEY).strip().lower()


def body_lines(concept: Document) -> list[MarkdownLine]:
    """Return the concept's body as Markdown lines, each with its line number."""
    return markdown_lines(concept.body, concept.body_line_number)


def headings_of(lines: Iterable[MarkdownLine]) -> list[tuple[int, int, str]]:
    """Return each heading of the prose: its line number, level and text."""
    found: list[tuple[int, int, str]] = []
    for line in lines:
        heading = heading_of(line.text) if line.kind == PROSE else None
        if heading is not None:
            found.append((line.line_number, heading.level, heading.text.strip()))
    return found


def labels_in(lines: Iterable[MarkdownLine]) -> set[str]:
    """Return the bold labels the prose opens lines with, `**Claim:**`, lower-cased, no colon."""
    found: set[str] = set()
    for line in lines:
        matched = BOLD_LABEL_PATTERN.match(line.written) if line.kind == PROSE else None
        if matched is not None:
            found.add(matched.group("label").strip().lower())
    return found


def missing_labels(lines: Iterable[MarkdownLine], labels: tuple[str, ...]) -> list[str]:
    """Return the labels of the template no line opens; `**Tests and eval cases:**` opens Tests."""
    present = labels_in(lines)
    return [
        label
        for label in labels
        if not any(written.startswith(label.lower()) for written in present)
    ]


def missing_sections(lines: list[MarkdownLine], sections: tuple[str, ...]) -> list[str]:
    """Return the sections of the template no heading of the lines starts."""
    heading_texts = [text.lower() for _, _, text in headings_of(lines)]
    return [
        section
        for section in sections
        if not any(text.startswith(section.lower()) for text in heading_texts)
    ]


def sections_under(
    lines: list[MarkdownLine], opens: re.Pattern[str]
) -> list[tuple[int, str, list[MarkdownLine]]]:
    """Return each section whose heading matches the pattern: its line, heading text and lines."""
    headings = headings_of(lines)
    found: list[tuple[int, str, list[MarkdownLine]]] = []
    for index, (line_number, level, text) in enumerate(headings):
        if opens.match(text) is None:
            continue
        start = next(
            position for position, line in enumerate(lines) if line.line_number == line_number
        )
        later_headings = [heading for heading in headings[index + 1 :] if heading[1] <= level]
        end = (
            next(
                position
                for position, line in enumerate(lines)
                if line.line_number == later_headings[0][0]
            )
            if later_headings
            else len(lines)
        )
        found.append((line_number, text, lines[start + 1 : end]))
    return found


def note(concept: Document, line_number: int, message: str) -> Note:
    """Return a note of this module on the concept."""
    return Note(concept.path, line_number, f"{NOTE_NAME}: {message}")


def audit_notes(concept: Document, lines: list[MarkdownLine]) -> list[Note]:
    """Return the notes on an audit: a finding without a label, the synthesis without a section."""
    findings = sections_under(lines, FINDING_HEADING_PATTERN)
    notes = [
        note(
            concept,
            line_number,
            f"the finding {text.split(']')[0]}] lacks the label(s) {', '.join(missing)}; the"
            " audit-codebase skill's finding template has five",
        )
        for line_number, text, section in findings
        for missing in [missing_labels(section, FINDING_LABELS)]
        if missing
    ]
    if concept.path.name == AUDIT_FILE:
        missing = missing_sections(lines, AUDIT_SECTIONS)
        if missing:
            notes.append(
                note(
                    concept,
                    concept.body_line_number,
                    f"{AUDIT_FILE} has no section {', '.join(missing)}; the audit-codebase skill's"
                    " synthesis lists them",
                )
            )
    return notes


def decision_notes(concept: Document, lines: list[MarkdownLine]) -> list[Note]:
    """Return the note on a decision record without one of its five labels."""
    missing = missing_labels(lines, DECISION_LABELS)
    if not missing:
        return []
    return [
        note(
            concept,
            concept.body_line_number,
            f"the decision lacks the label(s) {', '.join(f'**{label}:**' for label in missing)};"
            " the defend-decision skill's block has five",
        )
    ]


def sections_notes(
    concept: Document, lines: list[MarkdownLine], sections: tuple[str, ...], skill: str
) -> list[Note]:
    """Return the note on a document without one of the sections its skill lists."""
    missing = missing_sections(lines, sections)
    if not missing:
        return []
    return [
        note(
            concept,
            concept.body_line_number,
            f"{concept.path.name} has no section {', '.join(missing)};"
            f" the {skill} skill lists them",
        )
    ]


def plan_notes(concept: Document, lines: list[MarkdownLine]) -> list[Note]:
    """Return a note for each phase of the plan that does not state a label of the template."""
    return [
        note(
            concept,
            line_number,
            f"the phase {text.split(':')[0].split('.')[0].strip()} states no {', '.join(missing)};"
            " the kickoff skill asks each phase for Files, Tests and eval cases, Verify and Effort",
        )
        for line_number, text, section in sections_under(lines, PHASE_HEADING_PATTERN)
        for missing in [missing_labels(section, PHASE_LABELS)]
        if missing
    ]


def status_of_row(written: str) -> str | None:
    """Return a table row's status cell, or None when the line is not a row with one."""
    stripped = written.strip()
    if not stripped.startswith("|") or TABLE_HEADER_SEPARATOR_PATTERN.match(stripped):
        return None
    cells = [cell.strip() for cell in stripped.strip("|").split("|")]
    return cells[STATUS_CELL] if len(cells) > STATUS_CELL else None


def is_a_status(cell: str) -> bool:
    """Say whether a deliverable's status is one of the four the kickoff skill names."""
    plain = cell.strip("`").strip()
    return plain in DELIVERABLE_STATUSES or plain.startswith(MET_DIFFERENTLY)


def deliverables_notes(concept: Document, lines: list[MarkdownLine]) -> list[Note]:
    """Return a note for each row of the deliverables whose status is outside the four."""
    rows = [
        (line.line_number, status)
        for line in lines
        if line.kind == PROSE
        for status in [status_of_row(line.written)]
        if status is not None and status.lower() != "status"
    ]
    return [
        note(
            concept,
            line_number,
            f"the status `{status}` is not one of `Not yet`, `Met`, `Met differently: <why>` or"
            " `Owner to do`",
        )
        for line_number, status in rows
        if not is_a_status(status)
    ]


def rubric_notes(trace: Trace) -> list[Note]:
    """Return a note on the metrics' counts outside the rubric, on the first metric of that role."""
    notes: list[Note] = []
    for role, (fewest, most) in RUBRIC.items():
        metrics = [metric for metric in trace.key_metrics if metric.role == role]
        if not metrics or fewest <= len(metrics) <= most:
            continue
        first = metrics[0]
        notes.append(
            Note(
                first.document.path,
                first.document.body_line_number,
                f"{NOTE_NAME}: {len(metrics)} {role} metric(s); the define-key-metrics skill's"
                f" rubric asks for {RUBRIC_SAID[role]}",
            )
        )
    return notes


def users_notes(concept: Document, lines: list[MarkdownLine]) -> list[Note]:
    """Return the note on the users document without one of its sections."""
    return sections_notes(concept, lines, USERS_SECTIONS, "define-personas")


def architecture_notes(concept: Document, lines: list[MarkdownLine]) -> list[Note]:
    """Return the note on the architecture without one of its sections."""
    return sections_notes(concept, lines, ARCHITECTURE_SECTIONS, "plan-architecture")


def plan_file_notes(concept: Document, lines: list[MarkdownLine]) -> list[Note]:
    """Return the plan's phase notes for `PLAN.md` alone: a plan in `plans/` is a record."""
    return plan_notes(concept, lines) if concept.path.name == PLAN_FILE else []


NOTES_BY_TYPE: Final = {
    AUDIT_TYPE: audit_notes,
    DECISION_TYPE: decision_notes,
    USERS_TYPE: users_notes,
    ARCHITECTURE_TYPE: architecture_notes,
    PLAN_TYPE: plan_file_notes,
    DELIVERABLES_TYPE: deliverables_notes,
}


def concept_notes(concept: Document) -> list[Note]:
    """Return the notes on one concept, by its type."""
    if concept.frontmatter_problem is not None:
        return []
    kind = type_of(concept)
    if kind not in NOTES_BY_TYPE and concept.path.name != DELIVERABLES_FILE:
        return []
    notes_of = NOTES_BY_TYPE.get(kind, deliverables_notes)
    return notes_of(concept, body_lines(concept))


def template_notes(trace: Trace) -> list[Note]:
    """Return every note on the bundle's documents against the templates their skills set."""
    return [
        *(note for concept in trace.bundle.concepts for note in concept_notes(concept)),
        *rubric_notes(trace),
    ]
