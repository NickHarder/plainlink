#!/usr/bin/env python3
"""Say when a change weakens a check: what a branch's tests, evals and thresholds lost since a base.

    scripts/check_weakening.py [--base <revision>]     the gate's lint group, CI on a pull request

The owner's rule: never weaken a test, an eval expectation, a threshold or a baseline to make it
pass; a change to one states its reason in the same change. This compares the working tree with a
base, the merge base with origin/main (else main, or the revision given), and says:

    finding   a core eval case whose `expect` changed with no new `history` entry: red. The
              `write-evals` skill asks for the entry; the suite's model lets `history` stay empty.
    note      a number lowered or a floor turned off in evals/thresholds.yaml; evals/baseline.json
              rewritten; a test taken out of a test file (a `def test_` in Python, `func Test` in
              Go, `#[test]` in Rust, `it(` or `test(` in TypeScript); `skip`, `xfail`, `only` or
              `ignore` added to one; the MCP server's budgets.py changed. Each is explained in the
              pull request's text; `make look-ahead` carries them as its notes.

Exit 0: no finding, notes or none. Exit 1: a finding. Exit 2: it cannot run (no git, no base).
"""

from __future__ import annotations

import argparse
import re
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from typing import Final

EXIT_NOTHING_RED: Final = 0
EXIT_FINDING: Final = 1
EXIT_COULD_NOT_RUN: Final = 2
DEFAULT_BASES: Final = ("origin/main", "main")
PREFIX: Final = "weakening: "
CASES_FOLDER: Final = "evals/cases/"
CASE_SUFFIXES: Final = (".yaml", ".yml")
THRESHOLDS: Final = "evals/thresholds.yaml"
BASELINE: Final = "evals/baseline.json"
BUDGETS_NAME: Final = "budgets.py"
BUDGETS_FOLDER: Final = "mcp_server"
CORE_TIER: Final = "core"
TIER_KEY: Final = "tier"
EXPECT_KEY: Final = "expect"
HISTORY_KEY: Final = "history"
# A top-level key of a case's YAML, as the kit writes cases: at the first column.
TOP_LEVEL_KEY_PATTERN: Final = re.compile(r"^([A-Za-z_][\w-]*):(.*)$")
LIST_ITEM_PREFIX: Final = "- "
# A threshold: a key with a number, at any depth; a floor: a key with true or false.
NUMBER_LINE_PATTERN: Final = re.compile(r"^(\s*)([\w-]+):\s*(-?\d+(?:\.\d+)?)\s*(?:#.*)?$")
FLOOR_LINE_PATTERN: Final = re.compile(r"^(\s*)([\w-]+):\s*(true|false)\s*(?:#.*)?$")
# What names a test, by language, and what turns one off.
TEST_PATTERNS: Final = {
    ".py": re.compile(r"^\s*(?:async\s+)?def\s+(test_\w+)", re.MULTILINE),
    ".go": re.compile(r"^func\s+(Test\w+)", re.MULTILINE),
    ".rs": re.compile(r"^\s*#\[(test)\]", re.MULTILINE),
    ".ts": re.compile(r"^\s*(?:it|test)\(\s*(['\"`][^'\"`]*['\"`])", re.MULTILINE),
    ".tsx": re.compile(r"^\s*(?:it|test)\(\s*(['\"`][^'\"`]*['\"`])", re.MULTILINE),
    ".js": re.compile(r"^\s*(?:it|test)\(\s*(['\"`][^'\"`]*['\"`])", re.MULTILINE),
}
TURNED_OFF_PATTERN: Final = re.compile(
    r"pytest\.mark\.skip|pytest\.skip\(|pytest\.mark\.xfail|pytest\.xfail\(|\bit\.skip\(|\btest\.skip\(|\bit\.only\(|\btest\.only\(|\bt\.Skip\(|#\[ignore\]|\bxit\(|\bxtest\("
)
TEST_FOLDER_NAMES: Final = frozenset({"tests", "test", "__tests__"})
TEST_FILE_PATTERN: Final = re.compile(
    r"(?:^|/)(?:test_[^/]+\.py|[^/]+_test\.(?:py|go|ts|tsx|js)|[^/]+\.(?:test|spec)\.(?:ts|tsx|js))$"
)
DELETED: Final = "D"
ADDED: Final = "A"


class CannotRunError(Exception):
    """The check cannot run here; the message says why."""


@dataclass(frozen=True)
class Change:
    """One path the branch changed since the base, with its text then and now."""

    path: str
    status: str
    before: str
    after: str


def git(repository: Path, *arguments: str) -> subprocess.CompletedProcess[str]:
    """Run git in the repository and return what it did; never raises on a refusal.

    Raises:
        CannotRunError: git is not installed.
    """
    git_executable = shutil.which("git")
    if git_executable is None:
        message = "git is not installed"
        raise CannotRunError(message)
    return subprocess.run(  # noqa: S603  fixed arguments, no shell, the executable is resolved
        [git_executable, "-C", str(repository), *arguments],
        capture_output=True,
        text=True,
        # A modified binary file (an icon, a screenshot) is shown too; it is never a case or a
        # test, so its bytes are only replaced, never read.
        errors="replace",
        check=False,
    )


def repository_root() -> Path:
    """Return the repository the working directory is in.

    Raises:
        CannotRunError: Outside a git repository.
    """
    done = git(Path.cwd(), "rev-parse", "--show-toplevel")
    if done.returncode != 0:
        message = "not a git repository"
        raise CannotRunError(message)
    return Path(done.stdout.strip())


def base_of(repository: Path, requested: str | None) -> tuple[str, str]:
    """Return the base's name and the merge base with it: the one given, else origin/main, main.

    Raises:
        CannotRunError: If no base can be read.
    """
    candidates = (requested,) if requested else DEFAULT_BASES
    for candidate in candidates:
        resolved = git(repository, "merge-base", "HEAD", candidate)
        if resolved.returncode == 0:
            return candidate, resolved.stdout.strip()
    message = f"no base to compare with: {', '.join(candidates)}; give --base <revision>"
    raise CannotRunError(message)


def text_at(repository: Path, commit: str, path: str) -> str:
    """Return a file's text at a commit, or nothing when it was not there."""
    shown = git(repository, "show", f"{commit}:{path}")
    return shown.stdout if shown.returncode == 0 else ""


def text_now(repository: Path, path: str) -> str:
    """Return a file's text in the working tree, or nothing when it is gone."""
    file = repository / path
    return file.read_text(encoding="utf-8", errors="replace") if file.is_file() else ""


def changes_since(repository: Path, base_commit: str) -> list[Change]:
    """Return each path changed since the base, committed or not, with its text then and now."""
    listed = git(repository, "diff", "--name-status", "--no-renames", base_commit)
    changes: list[Change] = []
    for line in listed.stdout.splitlines():
        status, _, path = line.partition("\t")
        if not path:
            continue
        changes.append(
            Change(
                path=path,
                status=status[:1],
                before=text_at(repository, base_commit, path) if status[:1] != ADDED else "",
                after=text_now(repository, path) if status[:1] != DELETED else "",
            )
        )
    return changes


def top_level_blocks(yaml_text: str) -> dict[str, str]:
    """Return each top-level key of a case's YAML with the text of its block, as written."""
    blocks: dict[str, str] = {}
    current_key = ""
    for line in yaml_text.splitlines():
        matched = TOP_LEVEL_KEY_PATTERN.match(line)
        if matched is not None:
            current_key = matched.group(1)
            blocks[current_key] = matched.group(2).strip()
        elif current_key and line.strip() and not line.lstrip().startswith("#"):
            blocks[current_key] = f"{blocks[current_key]}\n{line}"
    return blocks


def history_entries(block: str) -> int:
    """Return how many entries a case's `history` block holds."""
    return sum(1 for line in block.splitlines() if line.strip().startswith(LIST_ITEM_PREFIX))


def is_a_case(path: str) -> bool:
    """Say whether a path is an eval case."""
    return path.startswith(CASES_FOLDER) and path.endswith(CASE_SUFFIXES)


def case_findings(change: Change) -> list[str]:
    """Return the finding on a core case whose expectation changed with no new history entry."""
    if not is_a_case(change.path) or not change.before or not change.after:
        return []
    before, after = top_level_blocks(change.before), top_level_blocks(change.after)
    is_core = CORE_TIER in (before.get(TIER_KEY), after.get(TIER_KEY))
    expectation_changed = before.get(EXPECT_KEY) != after.get(EXPECT_KEY)
    new_entries = history_entries(after.get(HISTORY_KEY, "")) > history_entries(
        before.get(HISTORY_KEY, "")
    )
    if is_core and expectation_changed and not new_entries:
        return [
            f"finding: {change.path}: a core case's `expect` changed with no new `history` entry;"
            " add one (date, reason) in this change, or restore the expectation"
        ]
    return []


def numbers_in(text: str) -> dict[str, float]:
    """Return each key with a number in a thresholds file, by its indented key."""
    return {
        f"{matched.group(1)}{matched.group(2)}": float(matched.group(3))
        for matched in map(NUMBER_LINE_PATTERN.match, text.splitlines())
        if matched is not None
    }


def floors_in(text: str) -> dict[str, bool]:
    """Return each key with true or false in a thresholds file, by its indented key."""
    return {
        f"{matched.group(1)}{matched.group(2)}": matched.group(3) == "true"
        for matched in map(FLOOR_LINE_PATTERN.match, text.splitlines())
        if matched is not None
    }


def threshold_notes(change: Change) -> list[str]:
    """Return a note for each number lowered, and each floor turned off, in the thresholds file."""
    if change.path != THRESHOLDS:
        return []
    before_numbers, after_numbers = numbers_in(change.before), numbers_in(change.after)
    before_floors, after_floors = floors_in(change.before), floors_in(change.after)
    return [
        *(
            f"note: {THRESHOLDS}: {key.strip()} lowered from {before_numbers[key]:g}"
            f" to {after_numbers[key]:g}; say why in the pull request"
            for key in before_numbers
            if key in after_numbers and after_numbers[key] < before_numbers[key]
        ),
        *(
            f"note: {THRESHOLDS}: the floor {key.strip()} turned off; say why in the pull request"
            for key in before_floors
            if before_floors[key] and after_floors.get(key) is False
        ),
    ]


def baseline_notes(change: Change) -> list[str]:
    """Return the note on a rewritten baseline."""
    if change.path != BASELINE or not change.before:
        return []
    return [
        f"note: {BASELINE} rewritten; a baseline is written only from a green run"
        " (make evals-baseline): say why in the pull request"
    ]


def budgets_notes(change: Change) -> list[str]:
    """Return the note on the MCP server's budgets changed."""
    parts = PurePosixPath(change.path)
    if parts.name != BUDGETS_NAME or BUDGETS_FOLDER not in parts.parts:
        return []
    return [
        f"note: {change.path} changed; a budget is a check on what the server costs a model:"
        " say why"
    ]


def is_a_test_file(path: str) -> bool:
    """Say whether a path holds tests: in a tests folder, or named as a test file."""
    parts = PurePosixPath(path).parts
    in_a_test_folder = any(part in TEST_FOLDER_NAMES for part in parts[:-1])
    return (in_a_test_folder and PurePosixPath(path).suffix in TEST_PATTERNS) or bool(
        TEST_FILE_PATTERN.search(path)
    )


def test_names(path: str, text: str) -> list[str]:
    """Return the tests a file holds, by name; `#[test]` marks are counted by position."""
    pattern = TEST_PATTERNS.get(PurePosixPath(path).suffix)
    if pattern is None:
        return []
    found = pattern.findall(text)
    return [f"{name}#{position}" if name == "test" else name for position, name in enumerate(found)]


def test_notes(change: Change) -> list[str]:
    """Return a note on each test taken out of a test file, and on a test turned off."""
    if not is_a_test_file(change.path):
        return []
    before_names, after_names = (
        test_names(change.path, change.before),
        test_names(change.path, change.after),
    )
    removed = [name for name in before_names if name not in set(after_names)]
    turned_off = len(TURNED_OFF_PATTERN.findall(change.after)) - len(
        TURNED_OFF_PATTERN.findall(change.before)
    )
    return [
        *(
            [
                f"note: {change.path} deleted, with {len(before_names)} test(s);"
                " say why in the pull request"
            ]
            if change.status == DELETED and before_names
            else [
                f"note: {change.path}: the test {name.split('#')[0]} taken out;"
                " say why in the pull request"
                for name in removed
            ]
        ),
        *(
            [
                f"note: {change.path}: a test turned off (skip, xfail, only or ignore added);"
                " say why in the pull request"
            ]
            if turned_off > 0
            else []
        ),
    ]


def lines_for(changes: list[Change]) -> list[str]:
    """Return every finding and note on the changes, findings first."""
    findings = [line for change in changes for line in case_findings(change)]
    notes = [
        line
        for change in changes
        for line in (
            *threshold_notes(change),
            *baseline_notes(change),
            *budgets_notes(change),
            *test_notes(change),
        )
    ]
    return [*findings, *notes]


def main() -> int:
    """Print what the change weakened, and say whether anything is red."""
    parser = argparse.ArgumentParser(
        description="What this change weakened: tests, evals, thresholds."
    )
    parser.add_argument(
        "--base", help="the revision to compare with (default: origin/main, then main)"
    )
    arguments = parser.parse_args()
    try:
        repository = repository_root()
        base_name, base_commit = base_of(repository, arguments.base)
        lines = lines_for(changes_since(repository, base_commit))
    except CannotRunError as error:
        sys.stderr.write(f"{PREFIX}{error}\n")
        return EXIT_COULD_NOT_RUN
    sys.stdout.write("".join(f"{PREFIX}{line}\n" for line in lines))
    findings = sum(1 for line in lines if line.startswith("finding:"))
    if lines:
        sys.stdout.write(
            f"{PREFIX}{findings} finding(s), {len(lines) - findings} note(s)"
            f" against {base_name} ({base_commit[:7]})\n"
        )
    else:
        sys.stdout.write(f"{PREFIX}nothing weakened against {base_name} ({base_commit[:7]})\n")
    return EXIT_FINDING if findings else EXIT_NOTHING_RED


if __name__ == "__main__":
    sys.exit(main())
