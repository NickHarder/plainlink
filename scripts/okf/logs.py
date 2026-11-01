"""Check each `log.md`: the history of its part of the bundle, in dated entries, newest first.

A log says what changed and why, which the diff of a commit does not (OKF 0.2, section 9). Its
second-level headings are the dates of its entries:

    log   a `##` heading is not a date written as `## 2026-10-04`, or the dates do not run
          newest first

A heading is read as Markdown has it: indented by up to three spaces, or closed with a run of `#`,
it is still a heading; inside a code block or a comment it is not one.
"""

import datetime
import itertools
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Final

from okf.documents import Bundle, read_text_file
from okf.findings import LOG, Finding
from okf.markdown import heading_of, prose_lines

ENTRY_HEADING_LEVEL: Final = 2
ENTRY_HEADING_MARK: Final = "## "
LOG_FILE_NAME: Final = "log.md"
LOG_OPENING: Final = "# History\n\n"
BULLET: Final = "* "
BULLET_MARKS: Final = ("* ", "- ")
CONTINUATION_INDENT: Final = "  "
ISO_DATE_PATTERN: Final = re.compile(r"\d{4}-\d{2}-\d{2}")


@dataclass(frozen=True)
class DatedHeading:
    """One entry heading of a log: the line it is on, and its date when it has a real one."""

    line_number: int
    entry_date: datetime.date | None


def date_in(heading: str) -> datetime.date | None:
    """Return the date a heading states, or None when it is not a real date as year-month-day."""
    if not ISO_DATE_PATTERN.fullmatch(heading):
        return None
    try:
        return datetime.date.fromisoformat(heading)
    except ValueError:
        return None


def dated_headings(log_text: str) -> list[DatedHeading]:
    """Return the second-level headings of a log, in the order they are written."""
    headings = [(line.line_number, heading_of(line.text)) for line in prose_lines(log_text)]
    return [
        DatedHeading(line_number=line_number, entry_date=date_in(heading.text))
        for line_number, heading in headings
        if heading is not None and heading.level == ENTRY_HEADING_LEVEL
    ]


def log_file_findings(log_file: Path, log_text: str) -> list[Finding]:
    """Return what is wrong with the entry headings of one log."""
    headings = dated_headings(log_text)
    not_a_date = "a log's `##` headings are the dates of its entries, written as `## 2026-10-04`"
    undated_findings = [
        Finding(log_file, heading.line_number, LOG, not_a_date)
        for heading in headings
        if heading.entry_date is None
    ]
    dated = [heading for heading in headings if heading.entry_date is not None]
    out_of_order = "this entry is not older than the one above it; a log runs newest first"
    order_findings = [
        Finding(log_file, later_heading.line_number, LOG, out_of_order)
        for earlier_heading, later_heading in itertools.pairwise(dated)
        if earlier_heading.entry_date is not None
        and later_heading.entry_date is not None
        and later_heading.entry_date >= earlier_heading.entry_date
    ]
    return [*undated_findings, *order_findings]


def log_findings(bundle: Bundle) -> list[Finding]:
    """Return what is wrong with every log of the bundle.

    Raises:
        UnreadableBundleError: If a log cannot be read.
    """
    return [
        finding
        for log_file in bundle.log_files
        for finding in log_file_findings(log_file, read_text_file(log_file))
    ]


def indented(line: str) -> str:
    """Return a later line of an entry as a continuation of its bullet."""
    return f"{CONTINUATION_INDENT}{line}"


def entry_lines_of(entry: str) -> list[str]:
    """Return an entry as the lines it is written as: one bullet, its later lines indented."""
    lines = entry.strip().splitlines() or [""]
    first = lines[0] if lines[0].startswith(BULLET_MARKS) else f"{BULLET}{lines[0]}"
    rest = [
        line if line.startswith(CONTINUATION_INDENT) or not line.strip() else indented(line)
        for line in lines[1:]
    ]
    return [f"{line}\n" for line in (first, *rest)]


def with_entry(log_text: str, entry_date: datetime.date, entry: str) -> str:
    """Return the log with the entry under its date, at the top of the entries.

    The entry goes first under the top heading when that is the date's, else under a new heading
    for the date before the first heading; a log with no heading yet gets its first at the end.
    """
    lines = log_text.splitlines(keepends=True)
    heading_text = f"{ENTRY_HEADING_MARK}{entry_date.isoformat()}"
    first_heading = next(
        (index for index, line in enumerate(lines) if line.startswith(ENTRY_HEADING_MARK)), None
    )
    entry_lines = entry_lines_of(entry)
    if first_heading is not None and lines[first_heading].strip() == heading_text:
        return "".join([*lines[: first_heading + 1], *entry_lines, *lines[first_heading + 1 :]])
    block = [f"{heading_text}\n", *entry_lines]
    if first_heading is None:
        opening = lines if log_text.endswith("\n") or not lines else [*lines, "\n"]
        separated = [*opening, "\n"] if opening and opening[-1].strip() else opening
        return "".join([*separated, *block])
    return "".join([*lines[:first_heading], *block, "\n", *lines[first_heading:]])


def append_entry(bundle_directory: Path, entry: str, entry_date: datetime.date) -> Path:
    """Write the entry into the log under its date, and begin the log when there is none yet."""
    log_file = bundle_directory / LOG_FILE_NAME
    log_text = read_text_file(log_file) if log_file.is_file() else LOG_OPENING
    log_file.write_text(with_entry(log_text, entry_date, entry), encoding="utf-8")
    return log_file
