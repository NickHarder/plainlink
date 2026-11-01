#!/usr/bin/env python3
"""Where the work stands, in numbers the repository can be asked for.

    scripts/status.py [--plan <file>] [--phase <n>] [--base <ref>] [--now <time>] [--json]
    scripts/status.py --handoff [--no-gate] [--base <ref>] [--json]
    scripts/status.py --start-clock [--minutes <n>] [--one-shot]

    make status [PLAN=<file>] [PHASE=<n>]
    make handoff-facts [NO_GATE=1]

It reads what is already there and judges nothing: the `status-update` skill reads this and writes
the short update, the share done and the rough ETA in words. Each line starts with `status:`.

    branch        the branch, its commits since the base (origin/main, then main, or --base), when
                  the first of them was made and how long ago, the files changed, the files not
                  committed
    gates         the gate ladder (docs/PLAN.md, then the artifacts scripts/kit.conf names): how
                  many of its documents are committed, and which gate comes next
    deliverables  the rows of docs/DELIVERABLES.md by status: met (`Met`, `Met differently`),
                  not yet, owner to do
    phases        the plan's phases, each heading that starts with `Phase <n>`, with the hours its
                  `**Effort**` line states (minutes and days are read too, a day as 8 hours); with
                  --phase <n>, the phases before it are done and the share done is counted in
                  phases and in hours
    pace          with --phase: the time worked, against the hours planned for the phases done, as
                  a multiple of the plan. The time worked is counted over the commits since the
                  plan was committed (the commits HEAD reaches, so a full build's branches count
                  once merged): a gap of over two hours between two commits is a break and is
                  left out, and the time since the last commit counts while it is under two
                  hours. Without a committed plan, the branch's own commits are counted
    eta           with --phase: the hours planned ahead at that pace, rounded to the half hour; the
                  plan's own hours when there is no pace yet. Rough, and said so
    clock         the quick-mode clock of docs/METHOD.md, when there is one: the minutes left
                  (--clock prints this line alone, for the Stop hook, which says it at every
                  turn's end in quick mode; --start-clock writes the clock itself on the first
                  line under the method's "Quick mode" heading, the build green --minutes from now,
                  35 unless said, with `one-shot` when --one-shot is given, in place of a clock
                  already there, for quick-kickoff)
    handoff       with --handoff, the facts HANDOFF.md states, each line `handoff:`, for the
                  handoff skill to check and not recall: the date, the short commit and the
                  branch, the files not committed; the gate, run unless --no-gate (in the kit,
                  none); the look-ahead's notes (scripts/look_ahead.py); the concepts in draft
                  and the ones changed since their approval (scripts/okf_bundle.py status); the
                  deliverables marked Owner to do

An effort it cannot read is said and left out, and the totals say "at least". Nothing here is a
time of day: the owner's clock is theirs.

In the kit that makes projects, it skips the gate ladder, which a kit does not have.

Exit 0 when it ran, whatever it found: a number is something to read, never a red run. Exit 2
outside a git repository.
"""

from __future__ import annotations

import argparse
import datetime
import itertools
import json
import math
import os
import re
import subprocess
import sys
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Final

import blockers
import skill_costs

EXIT_RAN: Final = 0
EXIT_COULD_NOT_RUN: Final = 2

PREFIX: Final = "status: "
HANDOFF_PREFIX: Final = "handoff: "
ITEM_PREFIX: Final = "  - "
SCRIPTS_DIRECTORY: Final = Path(__file__).resolve().parent
LOOK_AHEAD_SCRIPT: Final = SCRIPTS_DIRECTORY / "look_ahead.py"
BUNDLE_SCRIPT: Final = SCRIPTS_DIRECTORY / "okf_bundle.py"
DOCS: Final = "docs"
NO_BYTECODE_VARIABLE: Final = "PYTHONDONTWRITEBYTECODE"
DATE_FORMAT: Final = "%Y-%m-%d"
NOTE_PREFIX: Final = "note: "
DRAFT: Final = "draft"
CHANGED_SINCE_APPROVAL: Final = "changed since"
GATE_NONE_IN_THE_KIT: Final = "none: the kit has no gate"
GATE_NOT_RUN: Final = "not run (--no-gate)"
PLAN: Final = "docs/PLAN.md"
DELIVERABLES: Final = "docs/DELIVERABLES.md"
METHOD: Final = "docs/METHOD.md"
KICKOFF: Final = "kickoff"
DEFAULT_BASES: Final = ("origin/main", "main")
WRITTEN_TIME_FORMAT: Final = "%Y-%m-%dT%H:%MZ"

MINUTES_IN_AN_HOUR: Final = 60
HOURS_IN_A_DAY: Final = 8
# A phase is a heading that starts with `Phase <n>`; what follows the number is its title.
PHASE_HEADING_PATTERN: Final = re.compile(
    r"^(?P<marks>#{1,6})\s*Phase\s+(?P<number>\d+)\b[\s,:.·-]*(?P<title>.*?)\s*$"
)
HEADING_PATTERN: Final = re.compile(r"^(?P<marks>#{1,6})\s")
# The effort a phase states, up to the next bold label (`**Cost**`) or the end of the line.
EFFORT_PATTERN: Final = re.compile(r"\*\*Effort[.:]?\*\*[.:]?\s*(?P<text>[^*\n]*)")
NUMBER_WORDS: Final = {
    "one": 1.0,
    "two": 2.0,
    "three": 3.0,
    "four": 4.0,
    "five": 5.0,
    "six": 6.0,
    "seven": 7.0,
    "eight": 8.0,
    "nine": 9.0,
    "ten": 10.0,
    "eleven": 11.0,
    "twelve": 12.0,
    "half an": 0.5,
    "half a": 0.5,
}
AMOUNT_PATTERN: Final = re.compile(
    r"(?P<amount>\d+(?:\.\d+)?|" + "|".join(NUMBER_WORDS) + r")\s*"
    r"(?P<unit>hours?|hrs?|h|minutes?|mins?|days?|d)\b",
    re.IGNORECASE,
)
HOUR_UNITS: Final = ("h", "hr", "hrs", "hour", "hours")
MINUTE_UNITS: Final = ("min", "mins", "minute", "minutes")

STATUS_COLUMN: Final = "status"
MET: Final = "met"
NOT_YET: Final = "not yet"
OWNER_TO_DO: Final = "owner to do"
TABLE_SEPARATOR_PATTERN: Final = re.compile(r"^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$")

# The clock quick-kickoff writes under the method's "Quick mode" heading.
CLOCK_PATTERN: Final = re.compile(
    r"Quick mode on since (?P<since>.+?); (?:one-shot; )?the build green by (?P<until>.+?)\."
)
QUICK_MODE_HEADING_PATTERN: Final = re.compile(r"^#{1,6}\s+Quick mode\s*$")
CLOCK_MINUTES_DEFAULT: Final = 35
CLOCK_SINCE_FORMAT: Final = "%Y-%m-%d %H:%M UTC"
CLOCK_UNTIL_FORMAT: Final = "%H:%M UTC"
ONE_SHOT_WORD: Final = "one-shot; "
# A time as the clock may write it: a date and a time, or a time alone, with or without a zone.
TIME_PATTERN: Final = re.compile(
    r"(?:(?P<date>\d{4}-\d{2}-\d{2})[T ]+)?(?P<hour>\d{1,2}):(?P<minute>\d{2})(?::\d{2})?"
    r"\s*(?P<zone>Z|UTC|[+-]\d{2}:?\d{2})?"
)
ZONE_NAMES: Final = ("Z", "UTC")

PHASE_DONE: Final = "done"
# A gap this long between two commits is a break, not work.
BREAK_MINUTES: Final = 120
SINCE_THE_PLAN: Final = "the plan was committed"
SINCE_THE_BRANCH: Final = "the branch's first commit"
SINCE_THE_START: Final = "the first commit"
PHASE_IN_PROGRESS: Final = "in progress"
PHASE_AHEAD: Final = "ahead"


@dataclass(frozen=True)
class BranchFacts:
    """The branch, what it holds since the base, and when its work started."""

    branch: str
    base: str
    is_the_base: bool
    commits: int
    first_commit_at: str
    minutes_since_first_commit: int | None
    files_changed: int
    files_uncommitted: int
    merge_base: str = ""


@dataclass(frozen=True)
class HandoffFacts:
    """What the handoff states, read from the repository: when, where, and what waits."""

    date: str
    commit: str
    branch: str
    files_uncommitted: int
    gate: str
    look_ahead: list[str]
    drafts: list[str]
    changed_since_approval: list[str]
    owner_to_do: list[str]
    bundle_problem: str


@dataclass(frozen=True)
class WorkTime:
    """The minutes worked on the commits since a start, and what that start was."""

    minutes: int
    since: str


@dataclass(frozen=True)
class Phase:
    """One phase of the plan: its number and title, the effort it states, and where it stands."""

    number: int
    title: str
    effort_text: str
    effort_hours: float | None
    state: str


@dataclass(frozen=True)
class Progress:
    """The share of the plan done, in phases and in hours, and the hours ahead."""

    phases_done: int
    phases_total: int
    in_progress: Phase | None
    hours_done: float
    hours_total: float
    hours_ahead: float
    unread: int


def duration_text(minutes: int) -> str:
    """Return minutes as `3 h`, `1 h 30 min` or `45 min`."""
    hours, rest = divmod(max(minutes, 0), MINUTES_IN_AN_HOUR)
    if hours and rest:
        return f"{hours} h {rest} min"
    return f"{hours} h" if hours else f"{rest} min"


def hours_text(hours: float) -> str:
    """Return hours as `2 h`, `1.5 h` or, under an hour, as minutes."""
    if hours < 1:
        return f"{round(hours * MINUTES_IN_AN_HOUR)} min"
    return f"{hours:g} h"


def percent_of(part: float, whole: float) -> int:
    """Return the share as a whole percentage, a half rounded up."""
    return math.floor(100 * part / whole + 0.5) if whole else 0


def to_the_half_hour(hours: float) -> float:
    """Return the hours rounded to the nearest half hour, a quarter rounded up."""
    return math.floor(hours * 2 + 0.5) / 2


def parse_time(text: str, default_date: datetime.date | None) -> datetime.datetime | None:
    """Return the instant a clock's time names, in UTC, or None when it cannot be read.

    A time without a date takes the date given; without a zone, UTC.
    """
    matched = TIME_PATTERN.search(text)
    if matched is None:
        return None
    date_text = matched.group("date")
    if date_text is None and default_date is None:
        return None
    date = datetime.date.fromisoformat(date_text) if date_text else default_date
    zone = zone_of(matched.group("zone") or "")
    if date is None:
        return None
    naive = datetime.datetime.combine(
        date, datetime.time(int(matched.group("hour")), int(matched.group("minute")))
    )
    return naive.replace(tzinfo=zone).astimezone(datetime.UTC)


def zone_of(zone_text: str) -> datetime.tzinfo:
    """Return the zone a clock's time names: `Z`, `UTC` or an offset; none is read as UTC."""
    if zone_text in ZONE_NAMES or not zone_text:
        return datetime.UTC
    signed = zone_text if ":" in zone_text else f"{zone_text[:3]}:{zone_text[3:]}"
    return datetime.datetime.fromisoformat(f"2000-01-01T00:00{signed}").tzinfo or datetime.UTC


def phase_state(number: int, current: int | None) -> str:
    """Return where a phase stands against the one in progress, or nothing when none is named."""
    if current is None:
        return ""
    if number < current:
        return PHASE_DONE
    return PHASE_IN_PROGRESS if number == current else PHASE_AHEAD


def branch_of(repository: Path) -> str:
    """Return the branch's name, or say that HEAD is on none."""
    return blockers.git(repository, "branch", "--show-current").stdout.strip() or "no branch"


def base_of(repository: Path, requested: str | None) -> tuple[str, str] | None:
    """Return the base's name and its merge-base with HEAD, or None when there is no base."""
    for candidate in (requested,) if requested else DEFAULT_BASES:
        done = blockers.git(repository, "merge-base", "HEAD", candidate)
        if done.returncode == 0 and done.stdout.strip():
            return candidate, done.stdout.strip()
    return None


def count_of(repository: Path, *arguments: str) -> int:
    """Return how many lines git prints for the arguments."""
    return len([line for line in blockers.git(repository, *arguments).stdout.splitlines() if line])


def branch_facts(
    repository: Path, requested_base: str | None, now: datetime.datetime
) -> BranchFacts:
    """Read the branch, its commits since the base and the time since the first of them."""
    branch = branch_of(repository)
    uncommitted = count_of(repository, "status", "--porcelain")
    base = base_of(repository, requested_base)
    if base is None:
        return BranchFacts(branch, "", False, 0, "", None, 0, uncommitted)
    base_name, merge_base = base
    is_the_base = base_name in (branch, f"origin/{branch}")
    first_lines = blockers.git(
        repository, "log", "--reverse", "--format=%aI", f"{merge_base}..HEAD"
    ).stdout.splitlines()
    commits = len([line for line in first_lines if line.strip()])
    if commits == 0:
        return BranchFacts(branch, base_name, is_the_base, 0, "", None, 0, uncommitted, merge_base)
    first_at = datetime.datetime.fromisoformat(first_lines[0].strip()).astimezone(datetime.UTC)
    minutes = max(int((now - first_at).total_seconds() // MINUTES_IN_AN_HOUR), 0)
    files_changed = count_of(repository, "diff", "--name-only", merge_base, "HEAD")
    return BranchFacts(
        branch,
        base_name,
        is_the_base,
        commits,
        first_at.strftime(WRITTEN_TIME_FORMAT),
        minutes,
        files_changed,
        uncommitted,
        merge_base,
    )


def branch_line(facts: BranchFacts) -> str:
    """Return the branch's line: what it holds, since when, and what is not committed."""
    uncommitted = f"{facts.files_uncommitted} file(s) not committed"
    if not facts.base:
        return (
            f"branch {facts.branch}; no base to compare with (origin/main or main); {uncommitted}"
        )
    if facts.is_the_base:
        return f"branch {facts.branch}, the base itself; nothing to compare; {uncommitted}"
    if facts.commits == 0:
        return f"branch {facts.branch}, no commit of its own since {facts.base}; {uncommitted}"
    ago = duration_text(facts.minutes_since_first_commit or 0)
    return (
        f"branch {facts.branch}, {facts.commits} commit(s) since {facts.base};"
        f" the first {facts.first_commit_at}, {ago} ago;"
        f" {facts.files_changed} file(s) changed, {facts.files_uncommitted} not committed"
    )


def commit_times(repository: Path, *arguments: str) -> list[datetime.datetime]:
    """Return the author times of the commits git log lists for the arguments, in UTC."""
    lines = blockers.git(repository, "log", "--format=%aI", *arguments).stdout.splitlines()
    return [
        datetime.datetime.fromisoformat(line.strip()).astimezone(datetime.UTC)
        for line in lines
        if line.strip()
    ]


def plan_added_in(repository: Path, plan_relative: str) -> str:
    """Return the oldest commit that added the plan, or nothing when none did."""
    listed = blockers.git(repository, "log", "--diff-filter=A", "--format=%H", "--", plan_relative)
    found = listed.stdout.split()
    return found[-1] if found else ""


def worked_minutes(times: list[datetime.datetime], now: datetime.datetime) -> int:
    """Return the minutes worked: the gaps under the break, and the time since the last commit."""
    ordered = sorted(times)
    gaps = [
        int((later - earlier).total_seconds() // MINUTES_IN_AN_HOUR)
        for earlier, later in itertools.pairwise(ordered)
    ]
    since_last = int((now - ordered[-1]).total_seconds() // MINUTES_IN_AN_HOUR) if ordered else -1
    counted = [gap for gap in [*gaps, since_last] if 0 <= gap <= BREAK_MINUTES]
    return sum(counted)


def plan_relative_to(repository: Path, plan_path: Path) -> str:
    """Return the plan's path from the repository's root, or nothing when it is outside it."""
    try:
        return plan_path.resolve().relative_to(repository.resolve()).as_posix()
    except ValueError:
        return ""


def work_time(
    repository: Path, plan_path: Path, merge_base: str, now: datetime.datetime
) -> WorkTime:
    """Count the time worked since the plan was committed, else since the branch began."""
    plan_relative = plan_relative_to(repository, plan_path)
    added_in = plan_added_in(repository, plan_relative) if plan_relative else ""
    if added_in and blockers.is_committed(repository, plan_relative):
        times = [
            *commit_times(repository, "-1", added_in),
            *commit_times(repository, f"{added_in}..HEAD"),
        ]
        return WorkTime(worked_minutes(times, now), SINCE_THE_PLAN)
    if merge_base:
        return WorkTime(
            worked_minutes(commit_times(repository, f"{merge_base}..HEAD"), now), SINCE_THE_BRANCH
        )
    return WorkTime(worked_minutes(commit_times(repository, "HEAD"), now), SINCE_THE_START)


def ladder_of(repository: Path) -> list[tuple[str, str]]:
    """Return the gate ladder: kickoff's plan, then each artifact scripts/kit.conf names."""
    conf = skill_costs.read_conf(repository / skill_costs.KIT_CONF)
    return [(KICKOFF, PLAN), *skill_costs.artifacts_of(conf).items()]


def ledger_minutes(repository: Path, skills: list[str]) -> dict[str, int | None]:
    """Return each skill's median minutes a run from the project's ledger; None without one."""
    reading = skill_costs.read_ledger(repository / skill_costs.LEDGER)
    return {
        skill: skill_costs.median_minutes_of([run for run in reading.runs if run.skill == skill])
        for skill in skills
    }


def ledger_runs(repository: Path, skill: str) -> int:
    """Return how many runs of the skill the project's ledger holds."""
    reading = skill_costs.read_ledger(repository / skill_costs.LEDGER)
    return sum(1 for run in reading.runs if run.skill == skill)


def gates_facts(repository: Path) -> dict[str, object]:
    """Count the ladder's documents committed, name what comes next, and time the gates ahead."""
    ladder = ladder_of(repository)
    committed = [document for _, document in ladder if blockers.is_committed(repository, document)]
    waiting = [(skill, document) for skill, document in ladder if document not in committed]
    ahead_minutes = ledger_minutes(repository, [skill for skill, _ in waiting])
    ahead_runs = {skill: ledger_runs(repository, skill) for skill, _ in waiting}
    if not waiting:
        next_text = "the build"
    else:
        skill, document = waiting[0]
        written = (repository / document).is_file()
        next_text = (
            f"{document} written, not committed"
            if written
            else f"next {skill}, which writes {document}"
        )
    return {
        "committed": len(committed),
        "total": len(ladder),
        "documents": committed,
        "next": next_text,
        "ahead_minutes": ahead_minutes,
        "ahead_runs": ahead_runs,
    }


def gate_time_text(minutes: int | None, runs: int) -> str:
    """Return a gate skill's time as the ledger has it: minutes, no time, or no history."""
    if minutes is not None:
        return f"about {minutes} min"
    return "no time recorded" if runs else "no history"


def gates_ahead_line(facts: dict[str, object]) -> str:
    """Return the gates still to run, each with the ledger's median minutes, or nothing."""
    ahead_minutes = facts["ahead_minutes"]
    ahead_runs = facts["ahead_runs"]
    if not isinstance(ahead_minutes, dict) or not isinstance(ahead_runs, dict) or not ahead_minutes:
        return ""
    timed = ", ".join(
        f"{skill} {gate_time_text(minutes, ahead_runs.get(skill, 0))}"
        for skill, minutes in ahead_minutes.items()
    )
    return f"gates ahead: {timed} (the ledger's median minutes a run)"


def gates_line(facts: dict[str, object]) -> str:
    """Return the gates' line: the count, the documents, and what comes next."""
    documents = facts["documents"]
    listed = f" ({', '.join(documents)})" if isinstance(documents, list) and documents else ""
    return (
        f"gates: {facts['committed']} of {facts['total']} documents committed{listed};"
        f" {facts['next']}"
    )


def status_cells(lines: list[str]) -> list[str]:
    """Return the status cell of each row of the first table with a Status column."""
    for index, line in enumerate(lines[:-1]):
        header_cells = [cell.strip().lower() for cell in line.strip().strip("|").split("|")]
        if STATUS_COLUMN not in header_cells or not TABLE_SEPARATOR_PATTERN.match(lines[index + 1]):
            continue
        column = header_cells.index(STATUS_COLUMN)
        cells: list[str] = []
        for row in lines[index + 2 :]:
            if not row.strip().startswith("|"):
                break
            row_cells = [cell.strip() for cell in row.strip().strip("|").split("|")]
            cells.append(row_cells[column].lower() if column < len(row_cells) else "")
        return cells
    return []


def deliverables_facts(repository: Path) -> dict[str, int] | None:
    """Count the deliverables by status, or None when the project has none."""
    text = blockers.read_if_there(repository / DELIVERABLES)
    if not text:
        return None
    cells = status_cells(text.splitlines())
    met = sum(1 for cell in cells if cell.startswith(MET))
    not_yet = sum(1 for cell in cells if cell.startswith(NOT_YET))
    owner = sum(1 for cell in cells if cell.startswith(OWNER_TO_DO))
    return {
        "rows": len(cells),
        "met": met,
        "not_yet": not_yet,
        "owner_to_do": owner,
        "other": len(cells) - met - not_yet - owner,
    }


def deliverables_line(facts: dict[str, int] | None) -> str:
    """Return the deliverables' line: met over all, then the rest by status."""
    if facts is None:
        return f"deliverables: no {DELIVERABLES}"
    other = f", {facts['other']} other" if facts["other"] else ""
    return (
        f"deliverables: {facts['met']} of {facts['rows']} met"
        f" ({percent_of(facts['met'], facts['rows'])}%); {facts['not_yet']} not yet,"
        f" {facts['owner_to_do']} owner to do{other}"
    )


def hours_of(effort_text: str) -> float | None:
    """Return the hours an effort states, the largest amount named, or None when none is read."""
    found: list[float] = []
    for matched in AMOUNT_PATTERN.finditer(effort_text):
        amount_text = matched.group("amount").lower()
        amount = NUMBER_WORDS.get(amount_text, 0.0) or float(amount_text)
        unit = matched.group("unit").lower()
        if unit in HOUR_UNITS:
            found.append(amount)
        elif unit in MINUTE_UNITS:
            found.append(amount / MINUTES_IN_AN_HOUR)
        else:
            found.append(amount * HOURS_IN_A_DAY)
    return max(found) if found else None


def phases_of(plan_text: str, current: int | None) -> list[Phase]:
    """Return the plan's phases, each with its effort and, given the current one, its state."""
    lines = plan_text.splitlines()
    starts = [
        (index, matched)
        for index, line in enumerate(lines)
        for matched in [PHASE_HEADING_PATTERN.match(line)]
        if matched is not None
    ]
    phases: list[Phase] = []
    for position, (start, matched) in enumerate(starts):
        level = len(matched.group("marks"))
        following = lines[start + 1 :]
        ends = [
            offset
            for offset, line in enumerate(following)
            for heading in [HEADING_PATTERN.match(line)]
            if heading is not None and len(heading.group("marks")) <= level
        ]
        next_start = (
            starts[position + 1][0] - start - 1 if position + 1 < len(starts) else len(following)
        )
        extent = following[: min([*ends, next_start])]
        effort = EFFORT_PATTERN.search("\n".join(extent))
        effort_text = effort.group("text").strip().rstrip(".") if effort else ""
        number = int(matched.group("number"))
        phases.append(
            Phase(
                number,
                matched.group("title"),
                effort_text,
                hours_of(effort_text),
                phase_state(number, current),
            )
        )
    return phases


def progress_of(phases: list[Phase]) -> Progress:
    """Return the share done: the phases before the current one, in count and in hours."""
    done = [phase for phase in phases if phase.state == PHASE_DONE]
    in_progress = next((phase for phase in phases if phase.state == PHASE_IN_PROGRESS), None)
    readable = [phase for phase in phases if phase.effort_hours is not None]
    hours_total = sum(phase.effort_hours or 0.0 for phase in readable)
    hours_done = sum(phase.effort_hours or 0.0 for phase in done if phase.effort_hours is not None)
    return Progress(
        len(done),
        len(phases),
        in_progress,
        hours_done,
        hours_total,
        hours_total - hours_done,
        len(phases) - len(readable),
    )


def phase_line(phase: Phase) -> str:
    """Return one phase's line: its number and title, its hours, and where it stands."""
    effort = (
        hours_text(phase.effort_hours)
        if phase.effort_hours is not None
        else f'effort not read ("{phase.effort_text}")'
    )
    state = f", {phase.state}" if phase.state else ""
    return f"  phase {phase.number}, {phase.title}: {effort}{state}"


def at_least(progress: Progress, hours: float) -> str:
    """Return the hours as text, with "at least" when an effort could not be read."""
    return f"at least {hours_text(hours)}" if progress.unread else hours_text(hours)


def phases_lines(
    plan_shown: str, phases: list[Phase], progress: Progress, current: int | None
) -> list[str]:
    """Return the phases' summary line and one line per phase."""
    if current is None:
        return [
            f"phases: {progress.phases_total} in {plan_shown},"
            f" {at_least(progress, progress.hours_total)} of effort in all;"
            " name the one in progress with --phase <n> for the share done and the ETA",
            *(phase_line(phase) for phase in phases),
        ]
    in_progress = (
        f', phase {current} in progress: "{progress.in_progress.title}"'
        if progress.in_progress
        else ""
    )
    behind_share = (
        f" ({percent_of(progress.hours_done, progress.hours_total)}%)"
        if not progress.unread
        else ""
    )
    return [
        f"phases: {progress.phases_done} of {progress.phases_total} done"
        f" ({percent_of(progress.phases_done, progress.phases_total)}%){in_progress};"
        f" {hours_text(progress.hours_done)} of {at_least(progress, progress.hours_total)}"
        f" of effort behind{behind_share}, {at_least(progress, progress.hours_ahead)} ahead",
        *(phase_line(phase) for phase in phases),
    ]


def pace_of(progress: Progress, worked: WorkTime) -> float | None:
    """Return the time worked as a multiple of the hours planned for the phases done, or None."""
    if not progress.phases_done or progress.hours_done <= 0 or worked.minutes <= 0:
        return None
    return round(worked.minutes / MINUTES_IN_AN_HOUR / progress.hours_done, 1)


def pace_line(progress: Progress, worked: WorkTime, pace: float | None) -> str:
    """Return the pace's line, or why there is no pace yet."""
    if pace is not None:
        return (
            f"pace: {duration_text(worked.minutes)} of work since {worked.since} (a gap over"
            f" {BREAK_MINUTES // MINUTES_IN_AN_HOUR} h is a break), against"
            f" {hours_text(progress.hours_done)} planned for the phases done: {pace:g}x the plan"
        )
    if not progress.phases_done:
        return "pace: no phase done yet, so no pace: the plan's own hours stand"
    if progress.hours_done <= 0:
        return (
            "pace: the phases done state no effort that could be read, so no pace:"
            " the plan's own hours stand"
        )
    return "pace: no work on a commit yet, so no pace: the plan's own hours stand"


def eta_hours(progress: Progress, pace: float | None) -> float:
    """Return the hours ahead at the pace, or as planned, to the half hour."""
    return to_the_half_hour(progress.hours_ahead * (pace if pace is not None else 1.0))


def eta_line(progress: Progress, pace: float | None, eta: float) -> str:
    """Return the ETA's line, rough and said so, with what it was worked out from."""
    if progress.hours_ahead <= 0 and progress.unread:
        return "eta: no effort ahead could be read; none"
    basis = (
        f"{at_least(progress, progress.hours_ahead)} in the plan at {pace:g}x"
        if pace is not None
        else "the plan's own hours, no pace yet"
    )
    return f"eta: about {hours_text(eta)} of work left, rough: {basis}"


def plan_facts(
    repository: Path,
    plan: Path | None,
    current: int | None,
    merge_base: str,
    now: datetime.datetime,
) -> tuple[list[str], dict[str, object]]:
    """Read the plan's phases and return their lines and their data."""
    plan_path = plan if plan is not None else repository / PLAN
    plan_shown = str(plan) if plan is not None else PLAN
    text = blockers.read_if_there(plan_path)
    if not text:
        return [f"plan: no {plan_shown}; name one with --plan <file>"], {"plan": plan_shown}
    phases = phases_of(text, current)
    if not phases:
        no_phase = f"plan: {plan_shown} has no phase heading (a heading that starts with Phase <n>)"
        return [no_phase], {"plan": plan_shown}
    numbers = [phase.number for phase in phases]
    if current is not None and current not in numbers:
        not_a_phase = (
            f"phases: {plan_shown} has no phase {current}; it has {min(numbers)} to {max(numbers)}"
        )
        return [not_a_phase], {
            "plan": plan_shown,
            "phases": {"total": len(phases), "list": [asdict(phase) for phase in phases]},
        }
    progress = progress_of(phases)
    lines = phases_lines(plan_shown, phases, progress, current)
    data: dict[str, object] = {
        "plan": plan_shown,
        "phases": {
            "total": progress.phases_total,
            "done": progress.phases_done,
            "in_progress": current,
            "hours_total": progress.hours_total,
            "hours_done": progress.hours_done,
            "hours_ahead": progress.hours_ahead,
            "unread": progress.unread,
            "list": [asdict(phase) for phase in phases],
        },
    }
    if current is None:
        return lines, data
    worked = work_time(repository, plan_path, merge_base, now)
    pace = pace_of(progress, worked)
    eta = eta_hours(progress, pace)
    data.update(
        {"work_minutes": worked.minutes, "work_since": worked.since, "pace": pace, "eta_hours": eta}
    )
    return [*lines, pace_line(progress, worked, pace), eta_line(progress, pace, eta)], data


def short_commit(repository: Path) -> str:
    """Return HEAD's short hash, or an empty text before the first commit."""
    return blockers.git(repository, "rev-parse", "--short", "HEAD").stdout.strip()


def gate_text(repository: Path, *, run_the_gate: bool) -> str:
    """Run the gate and say how it ended: green, red with its groups, or why it could not run."""
    if blockers.is_kit(repository):
        return GATE_NONE_IN_THE_KIT
    script = repository / blockers.GATE_SCRIPT
    if not script.is_file():
        return f"none: no {blockers.GATE_SCRIPT} here"
    if not run_the_gate:
        return GATE_NOT_RUN
    done = subprocess.run(  # noqa: S603  the project's own gate script, no shell
        [str(script)], cwd=repository, capture_output=True, text=True, check=False
    )
    printed = done.stdout + done.stderr
    if done.returncode == 0:
        return "green"
    if done.returncode == blockers.GATE_NOT_SET_UP:
        reason = next((line for line in reversed(printed.splitlines()) if line.strip()), "")
        return f"cannot run on this machine ({reason.strip()})"
    red = blockers.GATE_RED_PATTERN.search(printed)
    return f"red: {red.group(1).strip()}" if red else "red"


def look_ahead_notes(repository: Path, base: str | None) -> list[str]:
    """Return the look-ahead's notes without their `note: ` lead; a run that failed is one line."""
    done = subprocess.run(  # noqa: S603  the project's own script, no shell
        [sys.executable, "-B", str(LOOK_AHEAD_SCRIPT), *(["--base", base] if base else [])],
        cwd=repository,
        capture_output=True,
        text=True,
        check=False,
    )
    if done.returncode != EXIT_RAN:
        return [f"the look-ahead could not run: {done.stderr.strip() or done.stdout.strip()}"]
    return [
        line.removeprefix(NOTE_PREFIX)
        for line in done.stdout.splitlines()
        if line.startswith(NOTE_PREFIX)
    ]


def bundle_rows(repository: Path) -> tuple[list[str], list[str], str]:
    """Return the concepts in draft, those changed since their approval, and why none was read."""
    if not (repository / DOCS).is_dir():
        return [], [], f"no {DOCS}/ here"
    # The bundle check runs by its own shebang, `uv run --script`, which brings its PyYAML: this
    # script's interpreter is the system's and may have none.
    done = subprocess.run(  # noqa: S603  the project's own script, no shell
        [str(BUNDLE_SCRIPT), "status", DOCS],
        cwd=repository,
        env={**os.environ, NO_BYTECODE_VARIABLE: "1"},
        capture_output=True,
        text=True,
        check=False,
    )
    if done.returncode != 0:
        first_line = next(
            (line for line in (done.stderr + done.stdout).splitlines() if line.strip()), ""
        )
        return [], [], f"{DOCS}/ could not be read as a bundle ({first_line.strip()})"
    rows = [line.split(None, 3) for line in done.stdout.splitlines() if line.strip()]
    drafts = [cells[0] for cells in rows if len(cells) > 1 and cells[1] == DRAFT]
    changed = [
        cells[0] for cells in rows if len(cells) > 3 and cells[3].startswith(CHANGED_SINCE_APPROVAL)
    ]
    return drafts, changed, ""


def handoff_facts(
    repository: Path, base: str | None, now: datetime.datetime, *, run_the_gate: bool
) -> HandoffFacts:
    """Read what the handoff states: when and where it is written, and what waits."""
    drafts, changed, bundle_problem = bundle_rows(repository)
    return HandoffFacts(
        now.strftime(DATE_FORMAT),
        short_commit(repository),
        branch_of(repository),
        count_of(repository, "status", "--porcelain"),
        gate_text(repository, run_the_gate=run_the_gate),
        look_ahead_notes(repository, base),
        drafts,
        changed,
        blockers.owner_to_do_names(repository),
        bundle_problem,
    )


def listed(lead: str, items: list[str], unit: str) -> list[str]:
    """Return a line counting the items, then one line an item."""
    return [f"{lead}: {len(items)} {unit}", *(f"{ITEM_PREFIX}{item}" for item in items)]


def handoff_lines(facts: HandoffFacts) -> list[str]:
    """Return the handoff's facts as lines, the counted ones with their items under them."""
    notes = (
        listed("look-ahead", facts.look_ahead, "note(s)")
        if facts.look_ahead
        else ["look-ahead: no notes"]
    )
    bundle = (
        [f"drafts: {facts.bundle_problem}", f"changed since approval: {facts.bundle_problem}"]
        if facts.bundle_problem
        else [
            *listed("drafts", facts.drafts, "concept(s)"),
            *listed("changed since approval", facts.changed_since_approval, "concept(s)"),
        ]
    )
    return [
        f"written {facts.date}, at {facts.commit} on {facts.branch};"
        f" {facts.files_uncommitted} file(s) not committed",
        f"gate: {facts.gate}",
        *notes,
        *bundle,
        *listed("deliverables owner to do", facts.owner_to_do, "row(s)"),
    ]


def clock_line(now: datetime.datetime, minutes: int, *, one_shot: bool) -> str:
    """Return the clock as the method writes it: on since now, the build green minutes from now."""
    until = now + datetime.timedelta(minutes=minutes)
    one_shot_text = ONE_SHOT_WORD if one_shot else ""
    return (
        f"Quick mode on since {now.strftime(CLOCK_SINCE_FORMAT)}; {one_shot_text}the build green by"
        f" {until.strftime(CLOCK_UNTIL_FORMAT)}."
    )


def with_clock(method_lines: list[str], line: str) -> list[str]:
    """Return the method with the clock on the first line under its Quick mode heading.

    Raises:
        blockers.CannotRunError: If the method has no Quick mode heading.
    """
    heading_index = next(
        (
            index
            for index, text in enumerate(method_lines)
            if QUICK_MODE_HEADING_PATTERN.match(text)
        ),
        None,
    )
    if heading_index is None:
        message = f'{METHOD} has no "Quick mode" heading to write the clock under'
        raise blockers.CannotRunError(message)
    first_text_index = next(
        (
            index
            for index in range(heading_index + 1, len(method_lines))
            if method_lines[index].strip()
        ),
        len(method_lines),
    )
    if first_text_index < len(method_lines) and CLOCK_PATTERN.search(
        method_lines[first_text_index]
    ):
        return [*method_lines[:first_text_index], line, *method_lines[first_text_index + 1 :]]
    return [*method_lines[: heading_index + 1], "", line, *method_lines[heading_index + 1 :]]


def start_clock(repository: Path, now: datetime.datetime, minutes: int, *, one_shot: bool) -> str:
    """Write the clock into the method and return the line written.

    Raises:
        blockers.CannotRunError: If the method is not there, or has no Quick mode heading.
    """
    method = repository / METHOD
    if not method.is_file():
        message = f"{METHOD} is not here; quick mode has no method to carry its clock"
        raise blockers.CannotRunError(message)
    line = clock_line(now, minutes, one_shot=one_shot)
    method_lines = method.read_text(encoding="utf-8").split("\n")
    method.write_text("\n".join(with_clock(method_lines, line)), encoding="utf-8")
    return line


def clock_facts(repository: Path, now: datetime.datetime) -> tuple[str, dict[str, object]] | None:
    """Read the quick-mode clock and return its line and its data, or None when there is none."""
    text = blockers.read_if_there(repository / METHOD)
    matched = CLOCK_PATTERN.search(text)
    if matched is None:
        return None
    since_text, until_text = matched.group("since"), matched.group("until")
    since = parse_time(since_text, None)
    until = parse_time(until_text, since.date() if since else None)
    if since is None or until is None:
        unread = f"clock: {matched.group(0)} Its times could not be read"
        return unread, {"clock": matched.group(0)}
    minutes = round((until - now).total_seconds() / MINUTES_IN_AN_HOUR)
    left = f"{minutes} min left" if minutes >= 0 else f"{-minutes} min over"
    return (
        f"clock: quick mode on since {since_text}, the build green by {until_text}: {left}",
        {"clock": matched.group(0), "minutes_left": minutes},
    )


def run_alone(
    arguments: argparse.Namespace, repository: Path, now: datetime.datetime
) -> int | None:
    """Run the mode that prints or writes one thing alone, or return None for the whole status."""
    if arguments.start_clock:
        try:
            written = start_clock(repository, now, arguments.minutes, one_shot=arguments.one_shot)
        except blockers.CannotRunError as error:
            sys.stderr.write(f"status: {error}\n")
            return EXIT_COULD_NOT_RUN
        sys.stdout.write(f"{PREFIX}clock written in {METHOD}: {written}\n")
        return EXIT_RAN
    if arguments.clock:
        clock_alone = clock_facts(repository, now)
        sys.stdout.write(f"{PREFIX}{clock_alone[0]}\n" if clock_alone is not None else "")
        return EXIT_RAN
    if arguments.handoff:
        for_the_handoff = handoff_facts(
            repository, arguments.base, now, run_the_gate=not arguments.no_gate
        )
        if arguments.json:
            sys.stdout.write(json.dumps(asdict(for_the_handoff), indent=2) + "\n")
            return EXIT_RAN
        sys.stdout.write(
            "".join(f"{HANDOFF_PREFIX}{line}\n" for line in handoff_lines(for_the_handoff))
        )
        return EXIT_RAN
    return None


def main() -> int:
    """Print where the work stands, and say whether it ran."""
    parser = argparse.ArgumentParser(description="Where the work stands, in numbers.")
    parser.add_argument("--plan", type=Path, help="the plan to read (default: docs/PLAN.md)")
    parser.add_argument("--phase", type=int, help="the phase in progress; the ones before are done")
    parser.add_argument("--base", help="the ref to compare with (default: origin/main, then main)")
    parser.add_argument("--now", help="the time to count from, ISO 8601 (default: now)")
    parser.add_argument("--json", action="store_true", help="print the facts as JSON instead")
    parser.add_argument(
        "--clock", action="store_true", help="print the quick-mode clock's line alone, or nothing"
    )
    parser.add_argument(
        "--handoff",
        action="store_true",
        help="print what the handoff states, for the handoff skill",
    )
    parser.add_argument(
        "--no-gate", action="store_true", help="with --handoff, do not run the gate"
    )
    parser.add_argument(
        "--start-clock",
        action="store_true",
        help="write the quick-mode clock under the method's Quick mode heading, for quick-kickoff",
    )
    parser.add_argument(
        "--minutes",
        type=int,
        default=CLOCK_MINUTES_DEFAULT,
        help=f"with --start-clock, the build is green minutes from now ({CLOCK_MINUTES_DEFAULT})",
    )
    parser.add_argument(
        "--one-shot", action="store_true", help="with --start-clock, the clock says one-shot"
    )
    arguments = parser.parse_args()
    now = (
        datetime.datetime.fromisoformat(arguments.now).astimezone(datetime.UTC)
        if arguments.now
        else datetime.datetime.now(datetime.UTC)
    )
    try:
        repository = blockers.repository_root(Path.cwd())
    except blockers.CannotRunError as error:
        sys.stderr.write(f"status: {error}\n")
        return EXIT_COULD_NOT_RUN
    alone = run_alone(arguments, repository, now)
    if alone is not None:
        return alone
    kit = blockers.is_kit(repository)
    branch = branch_facts(repository, arguments.base, now)
    gates = None if kit else gates_facts(repository)
    deliverables = deliverables_facts(repository)
    plan_lines, plan_data = plan_facts(
        repository, arguments.plan, arguments.phase, branch.merge_base, now
    )
    clock = clock_facts(repository, now)
    lines = [
        *(["the kit: no gate ladder here"] if kit else []),
        branch_line(branch),
        *([gates_line(gates)] if gates is not None else []),
        *([gates_ahead_line(gates)] if gates is not None and gates_ahead_line(gates) else []),
        deliverables_line(deliverables),
        *plan_lines,
        *([clock[0]] if clock is not None else []),
    ]
    if arguments.json:
        facts: dict[str, object] = {
            **asdict(branch),
            "kit": kit,
            "gates": gates,
            "deliverables": deliverables,
            **plan_data,
            **(clock[1] if clock is not None else {}),
        }
        sys.stdout.write(json.dumps(facts, indent=2) + "\n")
        return EXIT_RAN
    sys.stdout.write("".join(f"{PREFIX}{line}\n" for line in lines))
    return EXIT_RAN


if __name__ == "__main__":
    sys.exit(main())
