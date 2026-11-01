#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["pyyaml>=6.0", "markdown-it-py>=3.0"]
# ///
"""Hold a directory to the Open Knowledge Format (OKF), version 0.2.

    scripts/okf_bundle.py check docs [--evals evals] [--repository .]    report what breaks a rule
    scripts/okf_bundle.py trace docs [--evals evals]    north star down to the cases  (make trace)
    scripts/okf_bundle.py index docs                    write the index files      (make docs-index)
    scripts/okf_bundle.py status docs                   where each concept stands (make docs-status)
    scripts/okf_bundle.py find docs [--type T] [--status S] [--tag G] [--tier R] [--json]
                                                        the concepts that match   (make docs-find)
    scripts/okf_bundle.py approve docs <concept> --by human:<id> [--at <time>] [--review <f>]
                                                        record an approval    (make docs-approve)
    scripts/okf_bundle.py reopen docs <concept>                                (make docs-reopen)
    scripts/okf_bundle.py touch docs <concept>... [--by <actor>] [--at <time>]   who wrote it,
                                                        and when; left out, --by is this
                                                        session's CLI; several concepts at once
    scripts/okf_bundle.py log docs "<entry>" [--at <date>]     an entry under its date, newest first
    scripts/okf_bundle.py review-plan docs <review> [--evals evals]   the verdicts by concept,
                                                        and the approve commands they allow
    scripts/okf_bundle.py answer docs <review> --concept <path> --item <id> --done "<line>"
                                                  [--commit <sha>] [--at <time>] [--answer <md>]
    scripts/okf_bundle.py named docs <id> [--evals evals]   every file and line that names the id
    scripts/okf_bundle.py attest docs <concept> --receipt <file> --claimed <value>   (make attest)
                                                        [--write <concept>] writes the Measured line
    scripts/okf_bundle.py dashboard docs --out <file> --owner <id> [--commit <sha>] [--evals evals]
                                                        the dashboard as a file (make review FILE=1)
    scripts/okf_bundle.py serve docs --owner <id> --state <file> [--port <n>] [--evals evals]
                                     [--open] [--foreground | --stop]
                                                        the dashboard served; a saved review
                                                        lands in docs/reviews/     (make review)

`docs/` is this project's knowledge bundle: Markdown files with YAML frontmatter, read a level at a
time through `index.md`. The gate's lint group runs the check (scripts/gate.sh), and so does CI.
Approving and reopening are the owner's calls: an agent runs neither on its own.

The file runs through uv, which reads the dependency named above and the versions pinned in
scripts/okf_bundle.py.lock, so it needs no virtualenv and works in a project with no Python layer.
`make bootstrap` readies it once; after that it runs offline.

The rules are in scripts/okf/: findings.py names every one, and the comment that opens each module
says what its rules report. `frontmatter` and `type` are the format's own. `index` and `log` hold
those two files to the shape the format gives them, and ask for more than it does: an index in every
directory. The rest are this project's own, and stricter than the format, which lets a reader take a
bundle that breaks them.

`approve` records the time it is run at, or the one `--at` gives, and refuses a concept that breaks
a rule. With `--review`, it records an approval the owner gave on the dashboard, and refuses it
unless the review is the approver's, holds an approve verdict on the concept, and recorded the hash
the concept has now: an approval is of the text the owner saw. `dashboard` writes that page, one
file built from the bundle (see `okf.dashboard`). `attest` checks one number: it loads a
computation's contract, refuses what the contract does not allow, and asks the contract's attester
whether the receipt of a run backs the claimed value. `--version` prints the version of the format.

With `--evals`, the check also reads the eval cases beside the bundle: what each one guards and
which metric it feeds. With `--repository`, it is told where the repository is, and holds the
bundle to its `layout`; the gate and CI always say.

A note breaks no rule and fails no gate: a concept past its `stale_after`, one changed since its
approval by a writer who is named, a file in its `sources` that git says changed after it or that
is gone, or a gap in the trace whose floor is off. `index.md` and `log.md`
are reserved names at every level and are not concepts.

Exit 0: no findings; or the value is attested. Exit 1: findings, one a line, as path:line: rule
message, after the notes; or the value is refused. Exit 2: no command was given, the bundle could
not be read, or a command was given what it cannot work on.
"""

import argparse
import datetime
import json
import sys
from pathlib import Path
from typing import Final

from okf.actor import session_actor
from okf.applying import (
    Answer,
    ApplyingError,
    applied_findings,
    named_lines,
    plan_lines,
    record_answer,
)
from okf.approval import (
    ApprovalError,
    approval_findings,
    approval_notes,
    approve,
    approved_sha256,
    reopen,
    touch,
)
from okf.computation import CannotAttestError, attest_value, computation_findings
from okf.conformance import conformance_findings
from okf.dashboard import items_of, write_dashboard
from okf.documents import Bundle, Document, UnreadableBundleError, read_bundle
from okf.drift import drift_notes
from okf.findings import APPROVAL, Finding, Note
from okf.index import OKF_VERSION, index_findings, write_indexes
from okf.layout import layout_findings
from okf.logs import append_entry, log_findings
from okf.measured import measured_findings, write_measured
from okf.plans import plan_findings, plan_notes
from okf.policy import policy_findings
from okf.query import ConceptFilter, found_fields, found_line, matching_concepts
from okf.review import (
    APPROVE,
    approving_verdicts,
    is_review,
    review_findings,
    review_notes,
    verdicts_on,
    writer_of,
)
from okf.serve import serve_dashboard
from okf.standing import standing_rows
from okf.summaries import summary_notes
from okf.templates import template_notes
from okf.trace import Trace, read_trace, trace_findings, trace_notes, trace_report
from okf.trust import (
    HUMAN_PREFIX,
    HUMAN_REVIEWED,
    MACHINE_CONFIRMED,
    STATUSES,
    UNVERIFIED,
    is_actor,
    stale_notes,
    time_of,
    trust_findings,
)

EXIT_CLEAN: Final = 0
EXIT_FINDINGS: Final = 1
EXIT_COULD_NOT_RUN: Final = 2

CHECK_COMMAND: Final = "check"
TRACE_COMMAND: Final = "trace"
INDEX_COMMAND: Final = "index"
STATUS_COMMAND: Final = "status"
FIND_COMMAND: Final = "find"
APPROVE_COMMAND: Final = "approve"
REOPEN_COMMAND: Final = "reopen"
TOUCH_COMMAND: Final = "touch"
LOG_COMMAND: Final = "log"
ATTEST_COMMAND: Final = "attest"
DASHBOARD_COMMAND: Final = "dashboard"
SERVE_COMMAND: Final = "serve"
REVIEW_PLAN_COMMAND: Final = "review-plan"
ANSWER_COMMAND: Final = "answer"
NAMED_COMMAND: Final = "named"
COMMAND_HELP: Final = {
    CHECK_COMMAND: "report everything in the bundle that breaks a rule",
    TRACE_COMMAND: "print the trace from the north star down to the eval cases, and its gaps",
    INDEX_COMMAND: "write each directory's index.md from the concepts in it",
    STATUS_COMMAND: "list each concept's status, how far it is checked, and its approval",
    FIND_COMMAND: "list the concepts whose type, status, tag and trust tier match",
    APPROVE_COMMAND: "record the owner's approval of one concept as it now is",
    REOPEN_COMMAND: "put an approved concept back to draft, for a change the owner asked for",
    TOUCH_COMMAND: "record who wrote a concept's text as it now is, and when, in its generated",
    LOG_COMMAND: "write an entry in the bundle's log under its date, newest first",
    ATTEST_COMMAND: "check that a claimed value came from running a computation as sanctioned",
    DASHBOARD_COMMAND: "write the review dashboard: one page where the owner judges each item",
    SERVE_COMMAND: "serve the review dashboard from the project, so a saved review lands in it",
    REVIEW_PLAN_COMMAND: "list a review's verdicts by concept, and the approve commands they allow",
    ANSWER_COMMAND: "write one answer into a review: the entry under answers, the line of the body",
    NAMED_COMMAND: "list every file and line of the bundle and the suite that names an id",
}
COMMANDS_ON_ONE_CONCEPT: Final = (APPROVE_COMMAND, REOPEN_COMMAND, ATTEST_COMMAND, TOUCH_COMMAND)
COMMANDS_ON_THE_BUNDLE_ALONE: Final = (
    INDEX_COMMAND,
    STATUS_COMMAND,
    FIND_COMMAND,
    DASHBOARD_COMMAND,
    SERVE_COMMAND,
    LOG_COMMAND,
)
COMMANDS_ON_ONE_REVIEW: Final = (REVIEW_PLAN_COMMAND, ANSWER_COMMAND)
COMMANDS_THAT_READ_THE_EVALS: Final = (
    CHECK_COMMAND,
    TRACE_COMMAND,
    REVIEW_PLAN_COMMAND,
    NAMED_COMMAND,
    DASHBOARD_COMMAND,
    SERVE_COMMAND,
)
WRITTEN_TIME_FORMAT: Final = "%Y-%m-%dT%H:%M:%SZ"
TRUST_TIERS: Final = (UNVERIFIED, MACHINE_CONFIRMED, HUMAN_REVIEWED)


class UnusableArgumentError(Exception):
    """A command was given something it cannot work on; the message says what."""


def findings_in(trace: Trace, repository_directory: Path | None = None) -> list[Finding]:
    """Return everything in the bundle that breaks a rule, in the order of the files.

    The layout is held only when the repository's directory is given.

    Raises:
        UnreadableBundleError: If an index or a log cannot be read, or the repository's directory
            is not there.
    """
    bundle = trace.bundle
    concept_findings = [
        finding
        for concept in bundle.concepts
        for finding in (
            *conformance_findings(concept),
            *policy_findings(bundle, concept),
            *trust_findings(bundle, concept),
            *approval_findings(concept),
            *computation_findings(bundle, concept),
            *measured_findings(bundle, concept),
            *review_findings(bundle, concept, trace.cases),
            *applied_findings(bundle, concept, trace.cases),
            *plan_findings(concept),
        )
    ]
    return sorted(
        [
            *concept_findings,
            *index_findings(bundle),
            *log_findings(bundle),
            *trace_findings(trace),
            *(
                layout_findings(bundle, repository_directory)
                if repository_directory is not None
                else []
            ),
        ],
        key=lambda finding: finding.sort_key(),
    )


def notes_in(trace: Trace, now: datetime.datetime) -> list[Note]:
    """Return what a reader should know about the bundle that breaks no rule."""
    return sorted(
        [
            *(
                note
                for concept in trace.bundle.concepts
                for note in (
                    *stale_notes(concept, now),
                    *approval_notes(concept),
                    *drift_notes(trace.bundle, concept),
                    *review_notes(concept),
                    *summary_notes(concept),
                    *plan_notes(concept),
                )
            ),
            *trace_notes(trace),
            *template_notes(trace),
        ],
        key=lambda note: note.sort_key(),
    )


def check_bundle(
    bundle_directory: Path, evals_directory: Path | None, repository_directory: Path | None
) -> int:
    """Check the bundle, and the eval cases beside it when there are any, against every rule.

    Raises:
        UnreadableBundleError: If the bundle or the eval suite cannot be read.
    """
    trace = read_trace(read_bundle(bundle_directory), evals_directory)
    findings = findings_in(trace, repository_directory)
    notes = notes_in(trace, datetime.datetime.now(datetime.UTC))
    concept_count = len(trace.bundle.concepts)
    noted = f", {len(notes)} note(s)" if notes else ""
    # The notes go first. The gate shows the end of a red group's output, and what turned it red
    # must be there however many notes there are.
    sys.stdout.write("".join(f"{note.render()}\n" for note in notes))
    sys.stdout.write("".join(f"{finding.render()}\n" for finding in findings))
    if findings:
        sys.stdout.write(f"okf: {len(findings)} finding(s) in {concept_count} concept(s){noted}\n")
        return EXIT_FINDINGS
    sys.stdout.write(f"okf: {concept_count} concept(s), no findings{noted}\n")
    return EXIT_CLEAN


def show_trace(bundle_directory: Path, evals_directory: Path | None) -> int:
    """Print the trace from the north star down to the eval cases, and what it does not reach.

    Raises:
        UnreadableBundleError: If the bundle or the eval suite cannot be read.
    """
    trace = read_trace(read_bundle(bundle_directory), evals_directory)
    sys.stdout.write("".join(f"{line}\n" for line in trace_report(trace)))
    return EXIT_CLEAN


def write_index_files(bundle_directory: Path) -> int:
    """Write every index of the bundle that is missing or out of date, and say which.

    Raises:
        UnreadableBundleError: If the bundle cannot be read.
    """
    written_files, index_count = write_indexes(read_bundle(bundle_directory))
    if written_files:
        sys.stdout.write("".join(f"wrote {written_file}\n" for written_file in written_files))
        sys.stdout.write(f"okf: wrote {len(written_files)} index file(s)\n")
        return EXIT_CLEAN
    sys.stdout.write(f"okf: {index_count} index file(s), all current\n")
    return EXIT_CLEAN


def show_standing(bundle_directory: Path) -> int:
    """List where each concept of the bundle stands.

    Raises:
        UnreadableBundleError: If the bundle cannot be read.
    """
    rows = standing_rows(read_bundle(bundle_directory), datetime.datetime.now(datetime.UTC))
    sys.stdout.write("".join(f"{row}\n" for row in rows))
    return EXIT_CLEAN


def find_concepts(bundle_directory: Path, concept_filter: ConceptFilter, *, as_json: bool) -> int:
    """List the concepts that match every filter given, as index lines or as JSON.

    Raises:
        UnreadableBundleError: If the bundle cannot be read.
    """
    bundle = read_bundle(bundle_directory)
    found_concepts = matching_concepts(bundle, concept_filter)
    if as_json:
        found = [found_fields(concept) for concept in found_concepts]
        sys.stdout.write(f"{json.dumps(found, ensure_ascii=False, indent=2)}\n")
        return EXIT_CLEAN
    sys.stdout.write("".join(f"{found_line(concept)}\n" for concept in found_concepts))
    sys.stdout.write(f"okf: {len(found_concepts)} of {len(bundle.concepts)} concept(s) match\n")
    return EXIT_CLEAN


def concept_at(bundle: Bundle, concept_path: Path) -> Document:
    """Return the concept of the bundle that a path names.

    Raises:
        UnusableArgumentError: If the path is not a concept of the bundle.
    """
    named_file = concept_path.resolve()
    matching_concepts = [
        concept for concept in bundle.concepts if concept.path.resolve() == named_file
    ]
    if not matching_concepts:
        message = f"{concept_path} is not a concept of the bundle in {bundle.directory}"
        raise UnusableArgumentError(message)
    return matching_concepts[0]


def approval_time_text(given_time_text: str | None) -> str:
    """Return the time an approval is recorded at: the one given, or now.

    Raises:
        UnusableArgumentError: If the time given is not a time with an offset.
    """
    if given_time_text is None:
        return datetime.datetime.now(datetime.UTC).strftime(WRITTEN_TIME_FORMAT)
    if time_of(given_time_text) is None:
        message = (
            f"--at takes a time with an offset, such as 2026-10-04T12:00:00Z, not {given_time_text}"
        )
        raise UnusableArgumentError(message)
    return given_time_text


def hold_to_the_review(bundle: Bundle, review: Document, concept: Document, actor: str) -> None:
    """Refuse an approval through a review that does not stand behind it.

    The review is the approver's own, it holds an approve verdict on every item of the concept and
    no other verdict on it, and the hash it recorded is the concept's now: the owner approved the
    whole text they saw, and no other.

    Raises:
        UnusableArgumentError: If any of the three does not hold.
    """
    if not is_review(review):
        message = f"{review.path} is not a review: its `type` is not `Review`"
        raise UnusableArgumentError(message)
    writer = writer_of(review)
    if writer != actor:
        message = (
            f"the review {review.path} was written by {writer}, not by {actor}: an approval"
            " through a review is its writer's"
        )
        raise UnusableArgumentError(message)
    approving = approving_verdicts(bundle, review, concept)
    if not approving:
        message = f"the review {review.path} holds no approve verdict for {concept.path}"
        raise UnusableArgumentError(message)
    not_approving = [
        verdict for verdict in verdicts_on(bundle, review, concept) if verdict.verdict != APPROVE
    ]
    if not_approving:
        message = (
            f"the review {review.path} holds {len(not_approving)} verdict(s) on {concept.path}"
            " that are not approve: an approval of the whole waits for the next round"
        )
        raise UnusableArgumentError(message)
    hash_now = approved_sha256(concept)
    if any(verdict.concept_hash != hash_now for verdict in approving):
        message = (
            f"{concept.path} changed since the review {review.path}: its text is not the one the"
            " owner approved; build the dashboard again and ask again"
        )
        raise UnusableArgumentError(message)
    approved_items = {verdict.item for verdict in approving}
    items = [item.fragment for item in items_of(concept)]
    not_judged = [fragment for fragment in items if fragment not in approved_items]
    if not_judged:
        message = (
            f"the review {review.path} approves {len(items) - len(not_judged)} of {len(items)}"
            f" item(s) of {concept.path}: an approval of the whole waits until every item is judged"
        )
        raise UnusableArgumentError(message)


def approve_concept(
    bundle_directory: Path,
    concept_path: Path,
    actor: str,
    given_time_text: str | None,
    review_path: Path | None = None,
) -> int:
    """Record the owner's approval of one concept, unless the concept breaks a rule.

    Raises:
        UnreadableBundleError: If the bundle cannot be read.
        UnusableArgumentError: If the approver is not a person, the time is not one or is before
            the text was written, the path is not a concept, the review does not stand behind the
            approval, or the frontmatter cannot be changed safely.
    """
    if not is_actor(actor) or not actor.startswith(HUMAN_PREFIX):
        message = f"an approval is a person's: --by takes human:<id>, not {actor}"
        raise UnusableArgumentError(message)
    time_text = approval_time_text(given_time_text)
    bundle = read_bundle(bundle_directory)
    concept = concept_at(bundle, concept_path)
    if review_path is not None:
        hold_to_the_review(bundle, concept_at(bundle, review_path), concept, actor)
    # A text that changed under an earlier approval is exactly what a new approval settles.
    blocking_findings = [
        finding
        for finding in findings_in(read_trace(bundle, None))
        if finding.path == concept.path and finding.rule != APPROVAL
    ]
    if blocking_findings:
        sys.stdout.write("".join(f"{finding.render()}\n" for finding in blocking_findings))
        sys.stdout.write(
            f"okf: not approved: {concept.path} breaks {len(blocking_findings)} rule(s); fix them"
            " first\n"
        )
        return EXIT_FINDINGS
    try:
        approved_status = approve(concept, actor, time_text)
    except ApprovalError as error:
        raise UnusableArgumentError(str(error)) from error
    sys.stdout.write(
        f"okf: approved {concept.path} as {actor} at {time_text}; it is {approved_status}\n"
    )
    return EXIT_CLEAN


def reopen_concept(bundle_directory: Path, concept_path: Path) -> int:
    """Put one concept back to draft, so that a change the owner asked for can be made.

    Raises:
        UnreadableBundleError: If the bundle cannot be read.
        UnusableArgumentError: If the path is not a concept of the bundle, or its frontmatter
            cannot be changed safely.
    """
    concept = concept_at(read_bundle(bundle_directory), concept_path)
    if concept.frontmatter_problem is not None:
        message = f"{concept.path} has no frontmatter to reopen: {concept.frontmatter_problem}"
        raise UnusableArgumentError(message)
    try:
        reopen(concept)
    except ApprovalError as error:
        raise UnusableArgumentError(str(error)) from error
    sys.stdout.write(f"okf: reopened {concept.path}; it is a draft until it is approved again\n")
    return EXIT_CLEAN


def write_measured_line(
    bundle: Bundle,
    computation: Document,
    *,
    written_into: Path,
    claimed_text: str,
    details: dict[str, object],
    given_parameters: list[str],
) -> None:
    """Write the attested value's dated line into a concept, and stamp it when a session is known.

    Raises:
        UnusableArgumentError: If the path to write into is not a concept of the bundle.
    """
    target = concept_at(bundle, written_into)
    now = datetime.datetime.now(datetime.UTC)
    line = write_measured(
        target,
        date_text=now.strftime("%Y-%m-%d"),
        claimed_text=claimed_text,
        details=details,
        computation=computation,
        bundle_directory=bundle.directory,
        parameters=given_parameters,
    )
    sys.stdout.write(f"okf: wrote into {written_into}: {line}\n")
    actor = session_actor(Path.cwd())
    if actor is None:
        sys.stdout.write(
            f"okf: {written_into} not stamped: no transcript of a Claude Code session here;"
            f" `make docs-touch DOC={written_into} BY=<who>` records who wrote it\n"
        )
        return
    time_text = approval_time_text(None)
    try:
        touch(target, actor, time_text)
    except ApprovalError as error:
        raise UnusableArgumentError(str(error)) from error
    sys.stdout.write(f"okf: touched {written_into} as {actor} at {time_text}\n")


def attest_claim(
    bundle_directory: Path,
    concept_path: Path,
    receipt_file: Path,
    claimed_text: str,
    given_parameters: list[str],
    *,
    written_into: Path | None = None,
) -> int:
    """Say whether a claimed value was produced by running a computation the sanctioned way.

    With a concept to write into, the attested value's dated line goes there, under its title and
    in place of the line before.

    Raises:
        UnreadableBundleError: If the bundle cannot be read.
        UnusableArgumentError: If the path is not an attested computation that breaks no rule, or
            the receipt or the attester cannot be used, or the concept to write into is not one.
    """
    bundle = read_bundle(bundle_directory)
    concept = concept_at(bundle, concept_path)
    blocking_findings = [
        finding for finding in findings_in(read_trace(bundle, None)) if finding.path == concept.path
    ]
    if blocking_findings:
        sys.stdout.write("".join(f"{finding.render()}\n" for finding in blocking_findings))
        message = (
            f"{concept.path} breaks {len(blocking_findings)} rule(s); it attests nothing until"
            " they are fixed"
        )
        raise UnusableArgumentError(message)
    try:
        verdict = attest_value(
            bundle,
            concept,
            receipt_file,
            claimed_text,
            given_parameters,
            now=datetime.datetime.now(datetime.UTC),
        )
    except CannotAttestError as error:
        raise UnusableArgumentError(str(error)) from error
    detail_lines = "".join(f"  {key}: {value}\n" for key, value in verdict.details.items())
    if verdict.is_ok:
        given = " ".join(given_parameters)
        sys.stdout.write(
            f"attested: {concept.path}  {given}  claimed {claimed_text}\n{detail_lines}"
        )
        if written_into is not None:
            write_measured_line(
                bundle,
                concept,
                written_into=written_into,
                claimed_text=claimed_text,
                details=verdict.details,
                given_parameters=given_parameters,
            )
        return EXIT_CLEAN
    sys.stdout.write(f"refused: {concept.path}: {verdict.reason}\n{detail_lines}")
    return EXIT_FINDINGS


def touch_concept(
    bundle_directory: Path, concept_path: Path, given_actor: str | None, given_time_text: str | None
) -> int:
    """Record who wrote one concept's text as it now is, and when.

    Without an actor, it is this session's: `claude-code/<version>` from the newest transcript of
    this repository under Claude Code's config folder.

    Raises:
        UnreadableBundleError: If the bundle cannot be read.
        UnusableArgumentError: If the actor is not one, or none is given and no session's
            transcript gives one, the time is not one, the path is not a concept, or the
            frontmatter cannot be changed safely.
    """
    actor = given_actor if given_actor is not None else session_actor(Path.cwd())
    if actor is None:
        message = (
            "who wrote it: no --by, and no transcript of a Claude Code session here to read it"
            " from; give --by <producer>/<version> or human:<id>"
        )
        raise UnusableArgumentError(message)
    if not is_actor(actor):
        message = (
            f"who wrote it is an actor: --by takes <producer>/<version> or human:<id>, not {actor}"
        )
        raise UnusableArgumentError(message)
    time_text = approval_time_text(given_time_text)
    concept = concept_at(read_bundle(bundle_directory), concept_path)
    try:
        touch(concept, actor, time_text)
    except ApprovalError as error:
        raise UnusableArgumentError(str(error)) from error
    sys.stdout.write(f"okf: touched {concept_path} as {actor} at {time_text}\n")
    return EXIT_CLEAN


def write_log_entry(bundle_directory: Path, entry_text: str, date_text: str | None) -> int:
    """Write an entry into the bundle's log under its date, today's when none is given.

    Raises:
        UnusableArgumentError: If the date is not one written as year-month-day.
    """
    try:
        entry_date = (
            datetime.date.fromisoformat(date_text)
            if date_text
            else datetime.datetime.now(datetime.UTC).date()
        )
    except ValueError as error:
        message = f"--at takes a date as year-month-day, not {date_text}"
        raise UnusableArgumentError(message) from error
    log_file = append_entry(bundle_directory, entry_text, entry_date)
    sys.stdout.write(f"okf: log: an entry under {entry_date.isoformat()} in {log_file}\n")
    return EXIT_CLEAN


def write_dashboard_page(
    bundle_directory: Path,
    evals_directory: Path | None,
    out_file: Path,
    owner_id: str,
    commit: str,
) -> int:
    """Write the review dashboard from the bundle, and say where and how many items it shows.

    With the eval suite's directory, its cases are on the page too, and the trace reaches them.

    Raises:
        UnreadableBundleError: If the bundle or the eval suite cannot be read.
    """
    item_count = write_dashboard(
        read_bundle(bundle_directory),
        evals_directory,
        out_file=out_file,
        owner_id=owner_id,
        commit=commit,
        now=datetime.datetime.now(datetime.UTC),
    )
    sys.stdout.write(f"okf: dashboard: {item_count} item(s) at {out_file}\n")
    return EXIT_CLEAN


def argument_parser() -> argparse.ArgumentParser:
    """Return the parser for the command line: a subcommand, the bundle, then what it needs."""
    parser = argparse.ArgumentParser(
        prog="okf_bundle.py", description="Hold a directory to the Open Knowledge Format."
    )
    parser.add_argument("--version", action="version", version=f"okf-bundle, OKF {OKF_VERSION}")
    subcommands = parser.add_subparsers(dest="command", required=True)
    for command_name, command_help in COMMAND_HELP.items():
        command_parser = subcommands.add_parser(command_name, help=command_help)
        command_parser.add_argument(
            "bundle", type=Path, help="the bundle's directory, such as docs"
        )
        add_what_a_reading_command_needs(command_parser, command_name)
        add_what_a_writing_command_needs(command_parser, command_name)
    return parser


def add_what_a_reading_command_needs(
    command_parser: argparse.ArgumentParser, command_name: str
) -> None:
    """Add what a command that reads the bundle takes: the evals, the repository, the page."""
    if command_name in COMMANDS_THAT_READ_THE_EVALS:
        command_parser.add_argument(
            "--evals", type=Path, default=None, help="the eval suite's directory, such as evals"
        )
    if command_name == CHECK_COMMAND:
        command_parser.add_argument(
            "--repository",
            type=Path,
            default=None,
            help="the repository's root, such as . : also hold the bundle to its layout",
        )
    if command_name == FIND_COMMAND:
        command_parser.add_argument("--type", default=None, help="a `type`, in any case")
        command_parser.add_argument("--status", choices=STATUSES, default=None)
        command_parser.add_argument("--tag", default=None, help="one of the concept's `tags`")
        command_parser.add_argument("--tier", choices=TRUST_TIERS, default=None)
        command_parser.add_argument(
            "--json", action="store_true", help="answer with the fields as JSON, for a tool"
        )
    if command_name == DASHBOARD_COMMAND:
        command_parser.add_argument(
            "--out",
            type=Path,
            required=True,
            help="the page to write, such as a file in TMPDIR",
        )
    if command_name in (DASHBOARD_COMMAND, SERVE_COMMAND):
        command_parser.add_argument(
            "--owner", required=True, help="the owner's id, which the review is written as"
        )
        command_parser.add_argument(
            "--commit",
            default="",
            help="the commit the page was built from, for the review; served, git is asked",
        )
    if command_name == SERVE_COMMAND:
        command_parser.add_argument(
            "--state",
            type=Path,
            required=True,
            help="the file that says a server runs, such as one under TMPDIR",
        )
        command_parser.add_argument(
            "--port", type=int, default=0, help="the port on 127.0.0.1; 0 takes a free one"
        )
        command_parser.add_argument(
            "--open", action="store_true", help="open the page in the browser"
        )
        command_parser.add_argument(
            "--foreground",
            action="store_true",
            help="serve in this process until stopped, instead of starting one detached",
        )
        command_parser.add_argument(
            "--stop", action="store_true", help="end the server the state file names"
        )


def add_what_a_writing_command_needs(
    command_parser: argparse.ArgumentParser, command_name: str
) -> None:
    """Add what a command that writes a record takes: the concept, who, when, the entry."""
    if command_name == TOUCH_COMMAND:
        command_parser.add_argument(
            "concept", type=Path, nargs="+", help="the concepts' files, such as docs/AUDIT.md"
        )
    elif command_name in COMMANDS_ON_ONE_CONCEPT:
        command_parser.add_argument(
            "concept", type=Path, help="the concept's file, such as docs/AUDIT.md"
        )
    if command_name in COMMANDS_ON_ONE_REVIEW:
        command_parser.add_argument(
            "review", type=Path, help="the review's file, such as docs/reviews/<stamp>.md"
        )
    if command_name == NAMED_COMMAND:
        command_parser.add_argument("identifier", help="the id, such as UC-02")
    if command_name == ANSWER_COMMAND:
        command_parser.add_argument("--concept", required=True, help="as the verdict names it")
        command_parser.add_argument("--item", required=True, help="the item's id, as the verdict")
        command_parser.add_argument("--done", required=True, help="one line on what was done")
        command_parser.add_argument("--commit", default="", help="that commit's short sha")
        command_parser.add_argument("--at", default=None, help="the time; now when left out")
        command_parser.add_argument("--answer", default="", help="an ask's reply, Markdown")
    if command_name == APPROVE_COMMAND:
        command_parser.add_argument("--by", required=True, help="the owner, as human:<id>")
    if command_name == TOUCH_COMMAND:
        command_parser.add_argument(
            "--by",
            default=None,
            help="who wrote the text: <producer>/<version> or human:<id>;"
            " this session's claude-code and its version when left out",
        )
    if command_name in (APPROVE_COMMAND, TOUCH_COMMAND):
        command_parser.add_argument("--at", default=None, help="the time; now when left out")
    if command_name == APPROVE_COMMAND:
        command_parser.add_argument(
            "--review",
            type=Path,
            default=None,
            help="the review the owner saved from the dashboard, which holds the approval",
        )
    if command_name == LOG_COMMAND:
        command_parser.add_argument("entry", help="the entry, Markdown; a bullet is added")
        command_parser.add_argument(
            "--at", default=None, help="the entry's date, year-month-day; today when left out"
        )
    if command_name == ATTEST_COMMAND:
        command_parser.add_argument(
            "--receipt", type=Path, required=True, help="what the run handed back, as JSON"
        )
        command_parser.add_argument("--claimed", required=True, help="the value to check")
        command_parser.add_argument(
            "--write",
            type=Path,
            help="the concept to write the dated Measured line into, once the value is attested",
        )
        command_parser.add_argument(
            "--parameter",
            action="append",
            default=[],
            help="a value for a declared parameter, as name=value; repeat for each",
        )


def run_command_on_one_concept(parsed: argparse.Namespace) -> int:
    """Run a subcommand that works on one concept: approve, reopen or attest.

    Raises:
        UnreadableBundleError: If the bundle cannot be read.
        UnusableArgumentError: If the command was given something it cannot work on.
    """
    command_name: str = parsed.command
    bundle_directory: Path = parsed.bundle
    if command_name == TOUCH_COMMAND:
        touching_actor: str | None = parsed.by
        touch_time_text: str | None = parsed.at
        concept_paths: list[Path] = parsed.concept
        return max(
            touch_concept(bundle_directory, touched, touching_actor, touch_time_text)
            for touched in concept_paths
        )
    concept_path: Path = parsed.concept
    if command_name == REOPEN_COMMAND:
        return reopen_concept(bundle_directory, concept_path)
    if command_name == ATTEST_COMMAND:
        receipt_file: Path = parsed.receipt
        claimed_text: str = parsed.claimed
        given_parameters: list[str] = parsed.parameter
        written_into: Path | None = parsed.write
        return attest_claim(
            bundle_directory,
            concept_path,
            receipt_file,
            claimed_text,
            given_parameters,
            written_into=written_into,
        )
    actor: str = parsed.by
    given_time_text: str | None = parsed.at
    review_path: Path | None = parsed.review
    return approve_concept(bundle_directory, concept_path, actor, given_time_text, review_path)


def run_find(parsed: argparse.Namespace) -> int:
    """Run the find subcommand with the filters the command line gave.

    Raises:
        UnreadableBundleError: If the bundle cannot be read.
    """
    bundle_directory: Path = parsed.bundle
    type_name: str | None = parsed.type
    status: str | None = parsed.status
    tag: str | None = parsed.tag
    tier: str | None = parsed.tier
    as_json: bool = parsed.json
    concept_filter = ConceptFilter(type_name=type_name, status=status, tag=tag, tier=tier)
    return find_concepts(bundle_directory, concept_filter, as_json=as_json)


def run_command_on_the_bundle_alone(parsed: argparse.Namespace) -> int:
    """Run a subcommand that changes no concept: index, status, find, and the dashboard.

    The dashboard also reads the eval suite when it is told where it is.

    Raises:
        UnreadableBundleError: If the bundle, or the eval suite, cannot be read.
    """
    command_name: str = parsed.command
    bundle_directory: Path = parsed.bundle
    if command_name == INDEX_COMMAND:
        return write_index_files(bundle_directory)
    if command_name == LOG_COMMAND:
        entry_text: str = parsed.entry
        date_text: str | None = parsed.at
        return write_log_entry(bundle_directory, entry_text, date_text)
    if command_name == STATUS_COMMAND:
        return show_standing(bundle_directory)
    if command_name == FIND_COMMAND:
        return run_find(parsed)
    evals_directory: Path | None = parsed.evals
    owner_id: str = parsed.owner
    commit: str = parsed.commit
    if command_name == SERVE_COMMAND:
        state_file: Path = parsed.state
        port: int = parsed.port
        open_browser: bool = parsed.open
        foreground: bool = parsed.foreground
        stop: bool = parsed.stop
        return serve_dashboard(
            bundle_directory,
            evals_directory,
            owner_id=owner_id,
            commit=commit,
            state_file=state_file,
            port=port,
            open_browser=open_browser,
            foreground=foreground,
            stop=stop,
        )
    out_file: Path = parsed.out
    return write_dashboard_page(bundle_directory, evals_directory, out_file, owner_id, commit)


def run_command_on_one_review(parsed: argparse.Namespace) -> int:
    """Run review-plan or answer on one review of the bundle.

    Raises:
        UnreadableBundleError: If the bundle or the eval suite cannot be read.
        UnusableArgumentError: If the review is not a concept of the bundle, or the answer cannot
            be written.
    """
    command_name: str = parsed.command
    bundle_directory: Path = parsed.bundle
    review_path: Path = parsed.review
    if command_name == REVIEW_PLAN_COMMAND:
        evals_directory: Path | None = parsed.evals
        trace = read_trace(read_bundle(bundle_directory), evals_directory)
        review = concept_at(trace.bundle, review_path)
        lines = plan_lines(trace.bundle, review, trace.cases, review_path.as_posix())
        sys.stdout.write("".join([f"okf: {lines[0]}\n", *(f"{line}\n" for line in lines[1:])]))
        return EXIT_CLEAN
    bundle = read_bundle(bundle_directory)
    review = concept_at(bundle, review_path)
    concept_text: str = parsed.concept
    item: str = parsed.item
    done: str = parsed.done
    commit: str = parsed.commit
    answer: str = parsed.answer
    time_text = approval_time_text(parsed.at)
    try:
        record_answer(bundle, review, Answer(concept_text, item, done, commit, time_text, answer))
    except ApplyingError as error:
        raise UnusableArgumentError(str(error)) from error
    sys.stdout.write(f"okf: answered {item} of {concept_text} in {review_path}: {done}\n")
    return EXIT_CLEAN


def list_named(bundle_directory: Path, evals_directory: Path | None, identifier: str) -> int:
    """Print every file and line of the bundle and the suite that names the id.

    Raises:
        UnreadableBundleError: If the bundle or the eval suite cannot be read.
    """
    trace = read_trace(read_bundle(bundle_directory), evals_directory)
    lines = named_lines(trace.bundle, trace.cases, identifier)
    sys.stdout.write("".join(f"{line}\n" for line in lines))
    sys.stdout.write(f"okf: named {identifier}: {len(lines)} place(s)\n")
    return EXIT_CLEAN


def run_command(parsed: argparse.Namespace) -> int:
    """Run the subcommand the command line named.

    Raises:
        UnreadableBundleError: If the bundle cannot be read.
        UnusableArgumentError: If the command was given something it cannot work on.
    """
    command_name: str = parsed.command
    bundle_directory: Path = parsed.bundle
    if command_name in COMMANDS_ON_ONE_CONCEPT:
        return run_command_on_one_concept(parsed)
    if command_name in COMMANDS_ON_ONE_REVIEW:
        return run_command_on_one_review(parsed)
    if command_name == NAMED_COMMAND:
        named_evals: Path | None = parsed.evals
        identifier: str = parsed.identifier
        return list_named(bundle_directory, named_evals, identifier)
    if command_name in COMMANDS_ON_THE_BUNDLE_ALONE:
        return run_command_on_the_bundle_alone(parsed)
    evals_directory: Path | None = parsed.evals
    if command_name == TRACE_COMMAND:
        return show_trace(bundle_directory, evals_directory)
    repository_directory: Path | None = parsed.repository
    return check_bundle(bundle_directory, evals_directory, repository_directory)


def main(arguments: list[str]) -> int:
    """Run the command line, and say why when it cannot be run; argparse exits 2 on a bad one."""
    parsed = argument_parser().parse_args(arguments)
    try:
        return run_command(parsed)
    except (UnreadableBundleError, UnusableArgumentError) as error:
        sys.stderr.write(f"okf: {error}\n")
        return EXIT_COULD_NOT_RUN


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
