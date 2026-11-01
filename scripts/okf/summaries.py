"""Note the length of a summary: an Audit's or an Architecture's Summary section, in words.

The audit and the architecture skills ask for a summary of about 500 words, 450 to 550, and the
gate counts them instead of the agent:

    summary-length   the Summary of an Audit or an Architecture is not 450 to 550 words; the
                     note gives the count

A note and not a finding: quick mode asks for the length its skill says, which may be less. The
words are counted as a person would count them: on the lines of prose as written, a token with a
letter or a digit in it is a word, so a code span is one and a list mark, a heading's marks and a
comment are not.
"""

import re
from typing import Final

from okf.conformance import TYPE_KEY
from okf.documents import Document
from okf.findings import Note
from okf.markdown import PROSE, MarkdownLine, heading_of, markdown_lines

TYPES_WITH_A_SUMMARY: Final = ("audit", "architecture")
SUMMARY_HEADING: Final = "summary"
SUMMARY_HEADING_LEVEL: Final = 2
FEWEST_WORDS: Final = 450
MOST_WORDS: Final = 550
ABOUT_WORDS: Final = 500
COMMENT_PATTERN: Final = re.compile(r"<!--.*?-->", re.DOTALL)
A_LETTER_OR_DIGIT: Final = re.compile(r"[^\W_]")


def is_a_heading_of_level(line: MarkdownLine, highest_level: int) -> bool:
    """Return whether a line is a heading at the given level or above it."""
    heading = heading_of(line.text) if line.kind == PROSE else None
    return heading is not None and heading.level <= highest_level


def is_the_summary_heading(line: MarkdownLine) -> bool:
    """Return whether a line is the `## Summary` heading, in any case."""
    heading = heading_of(line.text) if line.kind == PROSE else None
    return (
        heading is not None
        and heading.level == SUMMARY_HEADING_LEVEL
        and heading.text.strip().lower() == SUMMARY_HEADING
    )


def summary_lines(lines: list[MarkdownLine]) -> tuple[int, list[MarkdownLine]] | None:
    """Return the Summary heading's line number and the lines of its section, or None."""
    heading_indexes = [index for index, line in enumerate(lines) if is_the_summary_heading(line)]
    if not heading_indexes:
        return None
    start_index = heading_indexes[0] + 1
    section_ends = [
        index
        for index in range(start_index, len(lines))
        if is_a_heading_of_level(lines[index], SUMMARY_HEADING_LEVEL)
    ]
    end_index = section_ends[0] if section_ends else len(lines)
    return lines[heading_indexes[0]].line_number, lines[start_index:end_index]


def words_in(written_line: str) -> int:
    """Return how many words a line holds: its tokens with a letter or a digit, comments out."""
    tokens = COMMENT_PATTERN.sub(" ", written_line).split()
    return sum(1 for token in tokens if A_LETTER_OR_DIGIT.search(token) is not None)


def word_count(lines: list[MarkdownLine]) -> int:
    """Return how many words the lines of prose hold as written."""
    return sum(words_in(line.written) for line in lines if line.kind == PROSE)


def summary_notes(concept: Document) -> list[Note]:
    """Return a note with the count when a Summary is shorter or longer than the skill asks."""
    if concept.text_field(TYPE_KEY).strip().lower() not in TYPES_WITH_A_SUMMARY:
        return []
    found = summary_lines(markdown_lines(concept.body, concept.body_line_number))
    if found is None:
        return []
    heading_line_number, section = found
    counted = word_count(section)
    if FEWEST_WORDS <= counted <= MOST_WORDS:
        return []
    message = (
        f"summary-length: the Summary is {counted} words; the skill asks for about"
        f" {ABOUT_WORDS} ({FEWEST_WORDS} to {MOST_WORDS})"
    )
    return [Note(concept.path, heading_line_number, message)]
