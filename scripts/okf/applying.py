"""Carry a review into the documents: the bookkeeping the `apply-review` skill did by hand.

A review holds the owner's verdicts; the skill carries each into the documents and answers it in the
review. Three steps of that were typed by hand, and each went wrong in its own way: grouping the
verdicts by concept and working out which concept every verdict approves, finding every place that
names an id the owner refused, and writing each answer twice, as a frontmatter entry with its commit
and time and as a line of the body. These do them:

    review-plan   the verdicts by concept, which are answered, and for a concept whose every item
                  the owner approved while its text is still the one they saw, the exact
                  `make docs-approve` command
    answer        one answer, written as the entry under `answers` and as the line under
                  `# Answers`, the ids in backticks
    named         every file and line of the bundle, and of the eval suite, that names an id

And two findings on a review whose answers claim more than the documents show, under the `review`
rule: an edit answered while the owner's text is not in the concept as written, and a refusal
answered while the owner's reason is not quoted in the concept (its cut list). A case of the suite
is judged whole, so neither is checked on one.
"""

from __future__ import annotations

import json
import re
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Final

import yaml

from okf.approval import (
    ApprovalError,
    approved_sha256,
    end_of_value,
    file_lines_of,
    frontmatter_lines_in,
    line_ending_of,
    nodes_by_key,
    write_frontmatter,
)
from okf.documents import Bundle, Document
from okf.findings import REVIEW, Finding
from okf.review import (
    ANSWERS_KEY,
    APPROVE,
    CONCEPT_KEY,
    EDIT,
    ITEM_KEY,
    REFUSE,
    Verdict,
    answered_items,
    case_named,
    concept_named,
    verdict_mappings,
    verdicts_of,
    writer_of,
    written_at,
)
from okf.trace import ID_PATTERN, EvalCase

DONE_KEY: Final = "done"
COMMIT_KEY: Final = "commit"
AT_KEY: Final = "at"
ANSWER_KEY: Final = "answer"
ANSWERS_HEADING: Final = "# Answers"
ENTRY_INDENT: Final = "  "
ASK: Final = "ask"
WHITESPACE_PATTERN: Final = re.compile(r"\s+")


class ApplyingError(Exception):
    """The command cannot do what it was asked; the message says why."""


def folded(text: str) -> str:
    """Return a text with its whitespace folded to single spaces, for a comparison as written."""
    return WHITESPACE_PATTERN.sub(" ", text).strip()


def make_path(bundle: Bundle, document: Document) -> str:
    """Return a document's path as `make` is given it: from the project's root, `docs/USERS.md`."""
    root = bundle.directory.resolve().parent
    resolved = document.path.resolve()
    return (
        resolved.relative_to(root).as_posix()
        if resolved.is_relative_to(root)
        else str(document.path)
    )


def grouped_by_concept(verdicts: Sequence[Verdict]) -> dict[str, list[Verdict]]:
    """Return the verdicts by the concept they name, in the order the review lists them."""
    groups: dict[str, list[Verdict]] = {}
    for verdict in verdicts:
        groups.setdefault(verdict.concept, []).append(verdict)
    return groups


def current_hash_of(concept: Document) -> str:
    """Return the hash the dashboard embeds for a concept as it now is."""
    return approved_sha256(concept)


def what_waits(bundle: Bundle, concept: Document | None, group: Sequence[Verdict]) -> str:
    """Say whether these verdicts let the concept's approval be recorded, and else why not."""
    if concept is None:
        return "a case of the suite, judged whole: no approval to record"
    not_approving = [verdict for verdict in group if verdict.verdict != APPROVE]
    if not_approving:
        kinds = sorted({verdict.verdict for verdict in not_approving})
        return f"the approval waits: {', '.join(kinds)} verdict(s) leave it to the next round"
    current = current_hash_of(concept)
    if any(verdict.concept_hash != current for verdict in group):
        return "the approval waits: the text changed since the owner saw it"
    return "every item approved as it still is"


def plan_lines(
    bundle: Bundle, review: Document, cases: Sequence[EvalCase], review_make_path: str
) -> list[str]:
    """Return the plan: the verdicts by concept, each answered or not, and the approve commands."""
    verdicts = verdicts_of(review)
    answered = answered_items(review)
    unanswered = sum(1 for verdict in verdicts if (verdict.concept, verdict.item) not in answered)
    lines = [
        f"review {review_make_path} by {writer_of(review)} at {written_at(review)}:"
        f" {len(verdicts)} verdict(s), {unanswered} unanswered"
    ]
    for concept_text, group in grouped_by_concept(verdicts).items():
        concept = concept_named(bundle, review, concept_text)
        case = case_named(bundle, cases, concept_text) if concept is None else None
        kinds = ", ".join(
            f"{sum(1 for verdict in group if verdict.verdict == kind)} {kind}"
            for kind in sorted({verdict.verdict for verdict in group})
        )
        where = (
            ""
            if concept is not None or case is not None
            else " (names nothing in the bundle or the suite)"
        )
        lines.append(f"{concept_text} ({len(group)} verdict(s): {kinds}){where}")
        for verdict in group:
            state = "answered" if (verdict.concept, verdict.item) in answered else "unanswered"
            words = (
                f' "{verdict.text}"'
                if verdict.verdict == EDIT
                else (f' "{verdict.note}"' if verdict.note else "")
            )
            lines.append(f"  {verdict.item}  {verdict.verdict}  {state}{words}")
        if concept is None and case is None:
            continue
        waits = what_waits(bundle, concept, group)
        if concept is not None and waits.startswith("every item approved"):
            lines.append(
                f"  -> make docs-approve DOC={make_path(bundle, concept)} REVIEW={review_make_path}"
                "  (once the gate is green)"
            )
        else:
            lines.append(f"  -> {waits}")
    return lines


def quoted(text: str) -> str:
    """Return a text as a YAML double-quoted scalar, which reads back as itself."""
    return json.dumps(text, ensure_ascii=False)


@dataclass(frozen=True)
class Answer:
    """One answer to a verdict, as the `answer` command is given it.

    The concept is the path the verdict names, the item its id, done the one line of what was
    done, commit the commit that did it (empty when none did), time_text when, and reply the
    answer to an ask, in Markdown, empty for the other verdicts.
    """

    concept: str
    item: str
    done: str
    commit: str
    time_text: str
    reply: str

    @property
    def fields(self) -> dict[str, object]:
        """Return the entry as the frontmatter reads it back."""
        return {
            CONCEPT_KEY: self.concept,
            ITEM_KEY: self.item,
            DONE_KEY: self.done,
            COMMIT_KEY: self.commit,
            AT_KEY: self.time_text,
            **({ANSWER_KEY: self.reply} if self.reply else {}),
        }


def entry_text(answer: Answer) -> str:
    """Return the answer as the dashboard's flow mapping, one line."""
    fields = [f"{key}: {quoted(str(value))}" for key, value in answer.fields.items()]
    return f"{{ {', '.join(fields)} }}"


def with_answer_added(frontmatter_lines: list[str], entry: str) -> list[str]:
    """Return the frontmatter with one more entry at the end of `answers`, the others as written.

    `answers: []`, as the dashboard writes a new review, becomes a list down the page.

    Raises:
        ApplyingError: If `answers` is written in a way a line cannot be added to.
    """
    line_ending = line_ending_of(frontmatter_lines)
    new_line = f"{ENTRY_INDENT}- {entry}{line_ending}"
    written = nodes_by_key(frontmatter_lines).get(ANSWERS_KEY)
    if written is None:
        return [*frontmatter_lines, f"{ANSWERS_KEY}:{line_ending}", new_line]
    key_node, value_node = written
    key_line_index = key_node.start_mark.line
    if isinstance(value_node, yaml.SequenceNode):
        if not value_node.flow_style and value_node.value:
            indent = " " * value_node.start_mark.column
            insert_index = end_of_value(frontmatter_lines, key_line_index)
            return [
                *frontmatter_lines[:insert_index],
                f"{indent}- {entry}{line_ending}",
                *frontmatter_lines[insert_index:],
            ]
        if value_node.flow_style and not value_node.value:
            key_line = frontmatter_lines[key_line_index]
            return [
                *frontmatter_lines[:key_line_index],
                f"{key_line[: value_node.start_mark.column].rstrip()}{line_ending}",
                new_line,
                *frontmatter_lines[key_line_index + 1 :],
            ]
    message = (
        f"`{ANSWERS_KEY}` is written in a way an entry cannot be added to; write it as a list,"
        " one `- { concept: ..., item: ..., done: ..., commit: ..., at: ... }` a line"
    )
    raise ApplyingError(message)


def body_line(answer: Answer) -> str:
    """Return the answer as the line of the body, the concept and the item in backticks."""
    when = f"`{answer.commit}`, {answer.time_text}" if answer.commit else answer.time_text
    reply = f": {answer.reply}" if answer.reply else ""
    return f"- `{answer.concept}` `{answer.item}`: {answer.done} ({when}){reply}"


def with_body_line(file_text: str, line: str) -> str:
    """Return the file's text with the line under `# Answers`, added at the end when absent."""
    lines = file_text.split("\n")
    heading_indexes = [index for index, text in enumerate(lines) if text.strip() == ANSWERS_HEADING]
    if not heading_indexes:
        trimmed = file_text.rstrip("\n")
        return f"{trimmed}\n\n{ANSWERS_HEADING}\n\n{line}\n"
    start = heading_indexes[0] + 1
    section_end = next(
        (index for index in range(start, len(lines)) if lines[index].startswith("#")), len(lines)
    )
    insert_at = section_end
    while insert_at > start and not lines[insert_at - 1].strip():
        insert_at -= 1
    if insert_at == start:
        return "\n".join([*lines[:start], "", line, *lines[start:]])
    return "\n".join([*lines[:insert_at], line, *lines[insert_at:]])


def record_answer(bundle: Bundle, review: Document, answer: Answer) -> None:
    """Write one answer into the review: the frontmatter entry, then the body line.

    Raises:
        ApplyingError: If the review holds no such verdict, or it is answered already, or an ask's
            answer carries no reply, or the frontmatter cannot be changed safely.
    """
    judged = (answer.concept, answer.item)
    matching = [
        verdict for verdict in verdicts_of(review) if (verdict.concept, verdict.item) == judged
    ]
    if not matching:
        message = (
            f"{review.path} holds no verdict on {answer.item} of {answer.concept};"
            " review-plan lists them"
        )
        raise ApplyingError(message)
    if judged in answered_items(review):
        message = f"{answer.item} of {answer.concept} is answered already in {review.path}"
        raise ApplyingError(message)
    if matching[0].verdict == ASK and not answer.reply:
        message = "an ask is answered with the reply: give --answer"
        raise ApplyingError(message)
    file_lines = file_lines_of(review.path)
    new_frontmatter = with_answer_added(frontmatter_lines_in(file_lines), entry_text(answer))
    existing = review.fields.get(ANSWERS_KEY)
    expected_fields = {
        **review.fields,
        ANSWERS_KEY: [*(existing if isinstance(existing, list) else []), answer.fields],
    }
    try:
        write_frontmatter(review, file_lines, new_frontmatter, expected_fields)
    except ApprovalError as error:
        raise ApplyingError(str(error)) from error
    with_line = with_body_line(review.path.read_text(encoding="utf-8"), body_line(answer))
    review.path.write_text(with_line, encoding="utf-8")


def named_lines(bundle: Bundle, cases: Sequence[EvalCase], identifier: str) -> list[str]:
    """Return every line of the bundle's concepts and the suite's cases that names the id."""
    root = bundle.directory.resolve().parent
    files: list[Path] = [concept.path for concept in bundle.concepts] + [
        case.path for case in cases
    ]
    found: list[str] = []
    for file in files:
        for number, line in enumerate(
            file.read_text(encoding="utf-8", errors="replace").splitlines(), start=1
        ):
            if any(match.group("identifier") == identifier for match in ID_PATTERN.finditer(line)):
                resolved = file.resolve()
                shown = (
                    resolved.relative_to(root).as_posix()
                    if resolved.is_relative_to(root)
                    else str(file)
                )
                found.append(f"{shown}:{number}: {line.strip()}")
    return found


def applied_findings(
    bundle: Bundle, review: Document, cases: Sequence[EvalCase] = ()
) -> list[Finding]:
    """Return the findings on answers that claim more than the documents show."""
    if review.frontmatter_problem is not None or ANSWERS_KEY not in review.fields:
        return []
    line_number = review.line_number_of(ANSWERS_KEY)
    answered = answered_items(review)
    findings: list[Finding] = []
    for verdict in verdicts_of(review):
        if (verdict.concept, verdict.item) not in answered or verdict.verdict not in (EDIT, REFUSE):
            continue
        concept = concept_named(bundle, review, verdict.concept)
        if concept is None:
            continue
        concept_text = folded(concept.path.read_text(encoding="utf-8", errors="replace"))
        if verdict.verdict == EDIT and verdict.text and folded(verdict.text) not in concept_text:
            findings.append(
                Finding(
                    review.path,
                    line_number,
                    REVIEW,
                    f"the edit of `{verdict.item}` is answered, and the owner's text is not in"
                    f" {verdict.concept} as written",
                )
            )
        if verdict.verdict == REFUSE and verdict.note and folded(verdict.note) not in concept_text:
            findings.append(
                Finding(
                    review.path,
                    line_number,
                    REVIEW,
                    f"the refusal of `{verdict.item}` is answered, and the owner's reason is not"
                    f" quoted in {verdict.concept}, where its cut list keeps it",
                )
            )
    return findings


def answers_of(review: Document) -> list[dict[object, object]]:
    """Return the review's answers, as written."""
    return verdict_mappings(review, ANSWERS_KEY)
