"""A measured value in a concept: the line `make attest WRITE=` writes, held to its computation.

The skills ask that a number in a document come from a run `make attest` accepted, written on one
line with its date, its parameters and a link to the computation that produced it:

    Measured 2026-10-04: 1.0 over 2 cases ([the eval pass rate](/computations/eval-pass-rate.md),
    `tier=core`, attested).

Until now a person wrote that line, and nothing tied it to a run the gate saw.
`scripts/okf_bundle.py attest ... --write <concept>` writes it once the value is attested, under
the concept's title and in place of the line before, and the check holds every such line:

    computation   a line that starts `Measured <date>:` whose paragraph links no attested
                  computation of the bundle, or does not say `attested`

A link is read as the `link` rule reads one: from the bundle's root when it starts with `/`, else
from the concept's own directory.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Final

from okf.computation import is_attested_computation
from okf.documents import Bundle, Document
from okf.findings import COMPUTATION, Finding
from okf.markdown import INLINE_LINK_PATTERN, ProseLine, destination_of, prose_lines
from okf.policy import linked_path

MEASURED_PATTERN: Final = re.compile(r"^Measured (?P<date>\d{4}-\d{2}-\d{2}):")
ATTESTED_WORD: Final = "attested"
TITLE_KEY: Final = "title"
BUNDLE_ROOT_PREFIX: Final = "/"
HEADING_PREFIX: Final = "# "
NO_COMPUTATION_MESSAGE: Final = (
    "a measured value links the attested computation that produced it and says so, `Measured"
    " <date>: <value> ([<computation>](/computations/<name>.md), `<parameters>`, attested).`, as"
    " `make attest WRITE=<concept>` writes it"
)


def paragraph_from(lines: list[ProseLine], start_index: int) -> list[ProseLine]:
    """Return the paragraph that starts at a line: the lines after it up to a blank one."""
    end_index = start_index + 1
    while (
        end_index < len(lines)
        and lines[end_index].text.strip()
        and lines[end_index].line_number == lines[end_index - 1].line_number + 1
    ):
        end_index += 1
    return lines[start_index:end_index]


def concept_linked(bundle: Bundle, document: Document, target: str) -> Document | None:
    """Return the concept of the bundle a link leads to, or None when it leads to no concept."""
    path = linked_path(bundle.directory, document, target)
    if path is None:
        return None
    resolved = path.resolve()
    return next(
        (concept for concept in bundle.concepts if concept.path.resolve() == resolved), None
    )


def names_an_attested_computation(bundle: Bundle, document: Document, text: str) -> bool:
    """Say whether a text links at least one attested computation of the bundle."""
    linked = [
        concept_linked(bundle, document, destination_of(matched))
        for matched in INLINE_LINK_PATTERN.finditer(text)
    ]
    return any(concept is not None and is_attested_computation(concept) for concept in linked)


def measured_findings(bundle: Bundle, document: Document) -> list[Finding]:
    """Return a finding for each measured line of a concept that is not tied to a computation."""
    lines = prose_lines(document.body, document.body_line_number)
    measured_indexes = [
        index for index, line in enumerate(lines) if MEASURED_PATTERN.match(line.text.strip())
    ]
    findings: list[Finding] = []
    for index in measured_indexes:
        paragraph_text = " ".join(line.text for line in paragraph_from(lines, index))
        if ATTESTED_WORD not in paragraph_text or not names_an_attested_computation(
            bundle, document, paragraph_text
        ):
            findings.append(
                Finding(
                    document.path, lines[index].line_number, COMPUTATION, NO_COMPUTATION_MESSAGE
                )
            )
    return findings


def measured_line(
    *,
    date_text: str,
    claimed_text: str,
    details: dict[str, object],
    computation: Document,
    bundle_directory: Path,
    parameters: list[str],
) -> str:
    """Return the line as the skills write it: the value, its details, the link, the parameters."""
    link = BUNDLE_ROOT_PREFIX + (
        computation.path.resolve().relative_to(bundle_directory.resolve()).as_posix()
    )
    title = computation.text_field(TITLE_KEY).strip() or computation.path.stem
    detail_text = (
        f" ({', '.join(f'{key} {value}' for key, value in details.items())})" if details else ""
    )
    parameter_text = f" `{' '.join(parameters)}`," if parameters else ""
    return (
        f"Measured {date_text}: {claimed_text}{detail_text} ([{title}]({link}),{parameter_text}"
        f" {ATTESTED_WORD})."
    )


def with_measured_line(body_lines: list[str], line: str) -> list[str]:
    """Return the body with the line in place of its first measured paragraph, or under the H1."""
    measured_index = next(
        (index for index, text in enumerate(body_lines) if MEASURED_PATTERN.match(text.strip())),
        None,
    )
    if measured_index is not None:
        end_index = measured_index + 1
        while end_index < len(body_lines) and body_lines[end_index].strip():
            end_index += 1
        return [*body_lines[:measured_index], line, *body_lines[end_index:]]
    heading_index = next(
        (index for index, text in enumerate(body_lines) if text.startswith(HEADING_PREFIX)), None
    )
    if heading_index is None:
        first_text_index = next(
            (index for index, text in enumerate(body_lines) if text.strip()), len(body_lines)
        )
        return [*body_lines[:first_text_index], line, "", *body_lines[first_text_index:]]
    return [*body_lines[: heading_index + 1], "", line, *body_lines[heading_index + 1 :]]


def write_measured(
    document: Document,
    *,
    date_text: str,
    claimed_text: str,
    details: dict[str, object],
    computation: Document,
    bundle_directory: Path,
    parameters: list[str],
) -> str:
    """Write the measured line into the concept's body and return the line written."""
    line = measured_line(
        date_text=date_text,
        claimed_text=claimed_text,
        details=details,
        computation=computation,
        bundle_directory=bundle_directory,
        parameters=parameters,
    )
    file_lines = document.path.read_text(encoding="utf-8").split("\n")
    before_the_body = file_lines[: document.body_line_number - 1]
    body_lines = file_lines[document.body_line_number - 1 :]
    document.path.write_text(
        "\n".join([*before_the_body, *with_measured_line(body_lines, line)]), encoding="utf-8"
    )
    return line
