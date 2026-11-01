"""Check each plan: every point where the owner acts says what kind of act it is.

The owner's rules ask for each such point on a line of its own, `**You act:** <what> (<kind>)`,
and `make blockers` prints those lines as they are, so the kind has to be there:

    plan   a `**You act:**` point of a concept of `type: Plan` names no kind in parentheses, such
           as `(decision)`, on its line, in the lines that follow it up to a blank line, or on a
           line of its own right after them; `**You act:** none` says nothing needs the owner

And a note, which fails nothing, since a plan is the owner's words, copied as they were approved:

    plan-kind   a kind, or a part of one, outside the vocabulary of `okf/kinds.py` (decision,
                creative, push, tag, deploy, approval, paid run, install, production, gate run,
                owner-only skill, stand by, on your machine, credential), which `make blockers`
                groups the points ahead by; such a point is grouped as `other`

A point quoted in backticks, or in a code block, is the form, not a point.
"""

import re
from typing import Final

from okf.conformance import TYPE_KEY
from okf.documents import Document
from okf.findings import PLAN, Finding, Note
from okf.kinds import KIND_PATTERN, OTHER_KIND, VOCABULARY_TEXT, parts_outside_the_vocabulary
from okf.markdown import ProseLine, prose_lines

PLAN_TYPE: Final = "plan"
POINT_START_PATTERN: Final = re.compile(r"^\s*(?:[-*+]\s+|\d+[.)]\s+)?\*\*You act:\*\*\s*(.*)$")
OUTSIDE_VOCABULARY_MESSAGE: Final = (
    "the kind `({written})` names {parts} outside the vocabulary ({vocabulary}); `make blockers`"
    " groups the points ahead by it, this one as `{other}`"
)
NONE_WORD: Final = "none"
NO_KIND_MESSAGE: Final = (
    "a point where the owner acts names its kind in parentheses, `**You act:** <what> (<kind>)`, "
    "such as (decision); `**You act:** none` says nothing needs the owner"
)


def is_a_plan(concept: Document) -> bool:
    """Return whether a concept is a plan, by its type in any case."""
    return concept.text_field(TYPE_KEY).strip().lower() == PLAN_TYPE


def paragraph_end(lines: list[ProseLine], start_index: int) -> int:
    """Return the index after a paragraph: its lines follow one another and none is blank."""
    end_index = start_index + 1
    while (
        end_index < len(lines)
        and lines[end_index].text.strip()
        and lines[end_index].line_number == lines[end_index - 1].line_number + 1
    ):
        end_index += 1
    return end_index


def lone_kind_follows(lines: list[ProseLine], end_index: int) -> bool:
    """Return whether the next line with text after a paragraph is a kind on a line of its own."""
    following = [line.text.strip() for line in lines[end_index:] if line.text.strip()]
    return bool(following) and KIND_PATTERN.fullmatch(following[0]) is not None


def point_names_its_kind(lines: list[ProseLine], start_index: int, what: str) -> bool:
    """Return whether a `**You act:**` point says its kind, or says that there is none."""
    if what.strip().lower().startswith(NONE_WORD):
        return True
    end_index = paragraph_end(lines, start_index)
    paragraph_text = " ".join(line.text for line in lines[start_index:end_index])
    return KIND_PATTERN.search(paragraph_text) is not None or lone_kind_follows(lines, end_index)


def written_kinds(lines: list[ProseLine], start_index: int) -> list[str]:
    """Return the kinds a point writes in parentheses, in its paragraph or on the line after it."""
    end_index = paragraph_end(lines, start_index)
    paragraph_text = " ".join(line.text for line in lines[start_index:end_index])
    in_the_paragraph = KIND_PATTERN.findall(paragraph_text)
    if in_the_paragraph:
        return [str(found) for found in in_the_paragraph]
    following = [line.text.strip() for line in lines[end_index:] if line.text.strip()]
    lone = KIND_PATTERN.fullmatch(following[0]) if following else None
    return [lone.group(1)] if lone else []


def plan_notes(concept: Document) -> list[Note]:
    """Return a note for each point whose kind, or a part of it, is outside the vocabulary."""
    if not is_a_plan(concept):
        return []
    lines = prose_lines(concept.body, concept.body_line_number)
    started = [(index, POINT_START_PATTERN.match(line.text)) for index, line in enumerate(lines)]
    return [
        Note(
            concept.path,
            lines[index].line_number,
            OUTSIDE_VOCABULARY_MESSAGE.format(
                written=written,
                parts=", ".join(f"`{part}`" for part in outside),
                vocabulary=VOCABULARY_TEXT,
                other=OTHER_KIND,
            ),
        )
        for index, matched in started
        if matched is not None
        for written in written_kinds(lines, index)
        for outside in [parts_outside_the_vocabulary(written)]
        if outside
    ]


def plan_findings(concept: Document) -> list[Finding]:
    """Return a finding for each point of a plan where the owner acts and no kind is named."""
    if not is_a_plan(concept):
        return []
    lines = prose_lines(concept.body, concept.body_line_number)
    started = [(index, POINT_START_PATTERN.match(line.text)) for index, line in enumerate(lines)]
    return [
        Finding(concept.path, lines[index].line_number, PLAN, NO_KIND_MESSAGE)
        for index, matched in started
        if matched is not None and not point_names_its_kind(lines, index, matched.group(1))
    ]
