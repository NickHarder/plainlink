"""A review: the owner's verdicts on the items of the bundle's concepts, as the dashboard writes it.

A concept of `type: Review` holds, in its frontmatter, one verdict for each item the owner judged
on the dashboard (`okf_bundle.py dashboard`), and one answer for each verdict the `apply-review`
skill has carried into the documents. The verdicts are the owner's record, so the review is written
by a person. An `ask` is the owner's question before a verdict: it changes no document, its note
is the question and its text, when there is one, the revision the owner has in mind, kept as a
draft; its answer carries the agent's reply as `answer`, which the next page shows. The rule:

    review   a review not written by a person; a verdict that names no concept of the bundle and
             no case of the suite, is none of `approve`, `edit`, `refuse`, `rethink` and `ask`,
             carries no hash of the concept, is a refusal, a rethink or an ask with no note, or an
             edit with no text; an answer to an ask with no `answer`; or an id written bare in the
             review's prose

A verdict names a concept by its path from the bundle's root (`/USERS.md`), and an eval case, which
is a file of the suite and not a concept, by its path from the project's root
(`evals/cases/grounding/G-01.yaml`); the check knows the cases when it reads the suite. An id in a
review is written in backticks: a code span is not prose, so an item the owner refused and the
agent cut never leaves a dangling id behind, and a heading in the review never defines one a
second time. A review with verdicts that have no answer yet is a note, never a finding: the
agent's work, which `apply-review` does.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Final

from okf.approval import SHA256_PATTERN
from okf.conformance import TYPE_KEY
from okf.documents import Bundle, Document
from okf.findings import REVIEW, Finding, Note
from okf.markdown import prose_lines, without_addresses
from okf.policy import BUNDLE_ROOT_PREFIX, linked_path, resolved_path
from okf.trace import ID_PATTERN, EvalCase
from okf.trust import AT_KEY, BY_KEY, GENERATED_KEY, HUMAN_PREFIX

REVIEW_TYPE: Final = "Review"
VERDICTS_KEY: Final = "verdicts"
ANSWERS_KEY: Final = "answers"
CONCEPT_KEY: Final = "concept"
ITEM_KEY: Final = "item"
HASH_KEY: Final = "hash"
ITEM_HASH_KEY: Final = "item_hash"
VERDICT_KEY: Final = "verdict"
NOTE_KEY: Final = "note"
TEXT_KEY: Final = "text"
ANSWER_KEY: Final = "answer"
REVIEWED_COMMIT_KEY: Final = "reviewed_commit"

APPROVE: Final = "approve"
EDIT: Final = "edit"
REFUSE: Final = "refuse"
RETHINK: Final = "rethink"
ASK: Final = "ask"
VERDICTS: Final = (APPROVE, EDIT, REFUSE, RETHINK, ASK)
# What the note of each verdict that needs one is: the owner's reason, angle or question.
NOTE_MEANINGS: Final = {
    REFUSE: "the owner's reason",
    RETHINK: "the angle to take",
    ASK: "the owner's question",
}


@dataclass(frozen=True)
class Verdict:
    """One verdict of a review: on which item of which concept, what, and the owner's words."""

    concept: str
    item: str
    concept_hash: str
    item_hash: str
    verdict: str
    note: str
    text: str


def is_review(document: Document) -> bool:
    """Return whether a concept is a review."""
    return document.text_field(TYPE_KEY) == REVIEW_TYPE


def text_of(mapping: dict[object, object], key: str) -> str:
    """Return a mapping's value as stripped text, or an empty text when it is not text."""
    value = mapping.get(key)
    return value.strip() if isinstance(value, str) else ""


def verdict_mappings(document: Document, key: str) -> list[dict[object, object]]:
    """Return the entries of a list field that are mappings; anything else is left out."""
    value = document.fields.get(key)
    if not isinstance(value, list):
        return []
    return [entry for entry in value if isinstance(entry, dict)]


def verdicts_of(document: Document) -> list[Verdict]:
    """Return every verdict of a review, as written; an entry that is not a mapping is skipped."""
    return [
        Verdict(
            concept=text_of(entry, CONCEPT_KEY),
            item=text_of(entry, ITEM_KEY),
            concept_hash=text_of(entry, HASH_KEY),
            item_hash=text_of(entry, ITEM_HASH_KEY),
            verdict=text_of(entry, VERDICT_KEY),
            note=text_of(entry, NOTE_KEY),
            text=text_of(entry, TEXT_KEY),
        )
        for entry in verdict_mappings(document, VERDICTS_KEY)
    ]


def answered_items(document: Document) -> frozenset[tuple[str, str]]:
    """Return the (concept, item) pairs of a review that an answer covers."""
    return frozenset(
        (text_of(entry, CONCEPT_KEY), text_of(entry, ITEM_KEY))
        for entry in verdict_mappings(document, ANSWERS_KEY)
    )


def concept_named(bundle: Bundle, review: Document, concept_text: str) -> Document | None:
    """Return the concept of the bundle a verdict names, or None when it names none."""
    if not concept_text:
        return None
    named_path = linked_path(bundle.directory, review, concept_text)
    resolved = resolved_path(named_path) if named_path is not None else None
    if resolved is None:
        return None
    matching = [concept for concept in bundle.concepts if resolved_path(concept.path) == resolved]
    return matching[0] if matching else None


def project_root(bundle: Bundle) -> Path:
    """Return the directory that holds the bundle: the project's root, which names a case."""
    return bundle.directory.resolve().parent


def case_path_text(bundle: Bundle, case: EvalCase) -> str:
    """Return a case's path as a review writes it: from the project's root, no leading slash."""
    resolved_case = resolved_path(case.path)
    root = project_root(bundle)
    if resolved_case is not None and resolved_case.is_relative_to(root):
        return resolved_case.relative_to(root).as_posix()
    return case.path.as_posix()


def case_named(bundle: Bundle, cases: Sequence[EvalCase], concept_text: str) -> EvalCase | None:
    """Return the case of the suite a verdict names by its path from the project's root, or None."""
    if not concept_text or concept_text.startswith(BUNDLE_ROOT_PREFIX):
        return None
    target = resolved_path(project_root(bundle) / concept_text)
    if target is None:
        return None
    matching = [case for case in cases if resolved_path(case.path) == target]
    return matching[0] if matching else None


def writer_of(document: Document) -> str:
    """Return who a concept says wrote its text, as written, or nothing when it does not say."""
    generated = document.fields.get(GENERATED_KEY)
    writer = generated.get(BY_KEY) if isinstance(generated, dict) else None
    return writer if isinstance(writer, str) else ""


def written_at(document: Document) -> str:
    """Return when a concept says it was written, as written, or nothing when it does not say."""
    generated = document.fields.get(GENERATED_KEY)
    value = generated.get(AT_KEY) if isinstance(generated, dict) else None
    return str(value) if value is not None else ""


def is_the_owners(document: Document) -> bool:
    """Return whether a review says a person wrote it."""
    return writer_of(document).startswith(HUMAN_PREFIX)


def verdict_problems(
    bundle: Bundle, review: Document, verdict: Verdict, cases: Sequence[EvalCase]
) -> list[str]:
    """Return what is wrong with one verdict, in the order a writer would fix it."""
    where = f"the verdict on `{verdict.item or '?'}` of `{verdict.concept or '?'}`"
    names_nothing = (
        concept_named(bundle, review, verdict.concept) is None
        and case_named(bundle, cases, verdict.concept) is None
    )
    return [
        *(
            [
                f"{where} names no concept of the bundle and no case of the suite: write the"
                " concept's path from the bundle's root, or the case's from the project's"
            ]
            if names_nothing
            else []
        ),
        *([f"{where} names no item"] if not verdict.item else []),
        *(
            [f"{where} must be one of {', '.join(f'`{name}`' for name in VERDICTS)}"]
            if verdict.verdict not in VERDICTS
            else []
        ),
        *(
            [f"{where} carries no `hash` of the concept as the owner saw it"]
            if not SHA256_PATTERN.fullmatch(verdict.concept_hash)
            else []
        ),
        *(
            [f"{where} is a {verdict.verdict} with no `note`: {NOTE_MEANINGS[verdict.verdict]}"]
            if verdict.verdict in NOTE_MEANINGS and not verdict.note
            else []
        ),
        *(
            [f"{where} is an edit with no `text`: the owner's words for the item"]
            if verdict.verdict == EDIT and not verdict.text
            else []
        ),
    ]


def bare_answer_findings(document: Document) -> list[Finding]:
    """Return a finding for each answer to an ask that carries no reply for the owner to read."""
    asked = frozenset(
        (verdict.concept, verdict.item)
        for verdict in verdicts_of(document)
        if verdict.verdict == ASK
    )
    line_number = document.line_number_of(ANSWERS_KEY)
    answered_without_a_reply = [
        (text_of(entry, CONCEPT_KEY), text_of(entry, ITEM_KEY))
        for entry in verdict_mappings(document, ANSWERS_KEY)
        if (text_of(entry, CONCEPT_KEY), text_of(entry, ITEM_KEY)) in asked
        and not text_of(entry, ANSWER_KEY)
    ]
    return [
        Finding(
            document.path,
            line_number,
            REVIEW,
            f"the answer on `{item or '?'}` of `{concept or '?'}` answers an ask with no"
            f" `{ANSWER_KEY}`: the reply the owner reads on the next page",
        )
        for concept, item in answered_without_a_reply
    ]


def bare_id_findings(document: Document) -> list[Finding]:
    """Return a finding for each id written bare in a review's prose, outside backticks."""
    return [
        Finding(
            document.path,
            line.line_number,
            REVIEW,
            f"`{matched.group('identifier')}` is written bare; in a review an id goes in"
            " backticks, so that a cut item never leaves a dangling id",
        )
        for line in prose_lines(document.body, document.body_line_number)
        for matched in ID_PATTERN.finditer(without_addresses(line.text))
    ]


def review_findings(
    bundle: Bundle, document: Document, cases: Sequence[EvalCase] = ()
) -> list[Finding]:
    """Return what keeps one review from being one the agent may act on.

    The cases are the suite's, when the check reads it: a verdict may name one of them.
    """
    if document.frontmatter_problem is not None or not is_review(document):
        return []
    line_number = document.line_number_of(VERDICTS_KEY)
    if VERDICTS_KEY not in document.fields:
        message = f"a review has `{VERDICTS_KEY}`: one entry for each item the owner judged"
        return [Finding(document.path, 1, REVIEW, message)]
    writer_findings = (
        []
        if is_the_owners(document)
        else [
            Finding(
                document.path,
                document.line_number_of(GENERATED_KEY),
                REVIEW,
                "a review is the owner's record: `generated.by` names a person, as `human:<id>`",
            )
        ]
    )
    verdict_findings = [
        Finding(document.path, line_number, REVIEW, problem)
        for verdict in verdicts_of(document)
        for problem in verdict_problems(bundle, document, verdict, cases)
    ]
    return [
        *writer_findings,
        *verdict_findings,
        *bare_answer_findings(document),
        *bare_id_findings(document),
    ]


def last_review_at(bundle: Bundle, concept: Document) -> str:
    """Return when the owner last judged a concept on the dashboard, as written, or nothing."""
    times = [
        written_at(review)
        for review in bundle.concepts
        if is_review(review) and verdicts_on(bundle, review, concept)
    ]
    return max(times, default="")


def unanswered_verdicts(document: Document) -> list[Verdict]:
    """Return the verdicts of a review that no answer covers yet."""
    answered = answered_items(document)
    return [
        verdict
        for verdict in verdicts_of(document)
        if (verdict.concept, verdict.item) not in answered
    ]


def review_notes(document: Document) -> list[Note]:
    """Return a note when a review has verdicts the agent has not answered."""
    if document.frontmatter_problem is not None or not is_review(document):
        return []
    waiting = unanswered_verdicts(document)
    if not waiting:
        return []
    message = (
        f"{len(waiting)} verdict(s) have no answer yet: the `apply-review` skill carries them"
        " into the documents and answers each"
    )
    return [Note(document.path, document.line_number_of(VERDICTS_KEY), message)]


def verdicts_on(bundle: Bundle, review: Document, concept: Document) -> list[Verdict]:
    """Return every verdict a review holds on one concept of the bundle."""
    target = resolved_path(concept.path)
    named_verdicts = [
        (verdict, concept_named(bundle, review, verdict.concept)) for verdict in verdicts_of(review)
    ]
    return [
        verdict
        for verdict, named in named_verdicts
        if named is not None and resolved_path(named.path) == target
    ]


def approving_verdicts(bundle: Bundle, review: Document, concept: Document) -> list[Verdict]:
    """Return the approve verdicts a review holds on one concept of the bundle."""
    return [
        verdict for verdict in verdicts_on(bundle, review, concept) if verdict.verdict == APPROVE
    ]
