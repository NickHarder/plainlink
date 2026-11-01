#!/usr/bin/env python3
"""The scanners the audit-security skill runs, as one command: the plan first, then the counts.

    scripts/security_scan.py [--confirm] [--out <folder>]
    make security-scan [CONFIRM=1] [OUT=<folder>]

Without `--confirm` it prints what would run and runs nothing: the scope (the files the project
wrote and the kit files it changed, from `scripts/kit_files.py`; every tracked file when that
cannot sort them, and why), the languages (the `languages` answer in `.copier-answers.yml`, and
each lock file git tracks), each scanner's command, what the command downloads, and which scanner
is not installed and would be skipped. The owner's rules ask before a download: this is the
question's text. With `--confirm` it runs each installed scanner, each report into the scratch
folder (`$TMPDIR/security-audit` unless `--out` names one), and prints the counts each report
holds, by severity. A count is a candidate: the skill reads the code at each location before it
is a finding. Nothing is installed here; a scanner that is missing is said and skipped.

Exit 0 when it ran. Exit 1 when an installed scanner wrote no report, or wrote one that cannot be
read. Exit 2 outside a git repository.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Final

EXIT_RAN: Final = 0
EXIT_A_SCANNER_FAILED: Final = 1
EXIT_NOT_A_REPOSITORY: Final = 2

PREFIX: Final = "security-scan: "
ANSWERS_FILE: Final = ".copier-answers.yml"
LANGUAGES_KEY: Final = "languages:"
GITLEAKS_CONFIG: Final = ".gitleaks.toml"
SCRATCH_FOLDER_NAME: Final = "security-audit"
KIT_FILES_SCRIPT: Final = "kit_files.py"
CONFIRM_COMMAND: Final = "make security-scan CONFIRM=1"
SEMGREP_PACKS_FOR_EVERY_PROJECT: Final = ("p/secrets", "p/owasp-top-ten")
SEMGREP_PACKS_BY_LANGUAGE: Final = {
    "python": ("p/python",),
    "typescript": ("p/typescript", "p/javascript"),
    "go": ("p/golang",),
    "rust": ("p/rust",),
}
LANGUAGE_BY_LOCK_FILE: Final = {
    "uv.lock": "python",
    "package-lock.json": "typescript",
    "go.sum": "go",
    "Cargo.lock": "rust",
}
SEMGREP_SEVERITIES: Final = ("ERROR", "WARNING", "INFO")
NPM_SEVERITIES: Final = ("critical", "high", "moderate", "low", "info")


class NotARepositoryError(Exception):
    """The command runs in a git repository, with git installed, and one of the two is missing."""


@dataclass(frozen=True)
class Scope:
    """The files a scan reads, and where the list came from."""

    paths: list[str]
    said: str


@dataclass(frozen=True)
class Step:
    """One scanner: its commands, in order, the report the last one leaves, and what it fetches."""

    name: str
    tool: str
    commands: list[list[str]]
    working_folder: Path
    report: Path
    report_from_stdout: bool
    downloads: str
    kind: str
    # Why the step is not run at all, when it is not: a scan with nothing in its scope would read
    # the whole tree instead, the kit's files the scope line said were out included.
    skipped: str = ""

    def shown_commands(self, scope_count: int) -> str:
        """Return the commands as one line, the scope's paths folded into a count."""
        shown = []
        for command in self.commands:
            words = [word for word in command if not word.startswith("\0")]
            folded = sum(1 for word in command if word.startswith("\0"))
            if folded:
                words.append(f"<{scope_count} path(s) in scope>")
            shown.append(" ".join(words))
        joined = " && ".join(shown)
        return f"{joined} > {self.report}" if self.report_from_stdout else joined


def git(arguments: list[str], working_folder: Path | None) -> subprocess.CompletedProcess[str]:
    """Run one git command and return what it did.

    Raises:
        NotARepositoryError: If git is not installed.
    """
    git_executable = shutil.which("git")
    if git_executable is None:
        message = "git is not installed; the scan reads the files it tracks and the history"
        raise NotARepositoryError(message)
    return subprocess.run(  # noqa: S603  fixed arguments, no shell, the executable is resolved
        [git_executable, *arguments],
        cwd=working_folder,
        capture_output=True,
        text=True,
        check=False,
    )


def repository_root() -> Path:
    """Return the root of the repository the command runs in.

    Raises:
        NotARepositoryError: If git finds no repository here.
    """
    found = git(["rev-parse", "--show-toplevel"], None)
    if found.returncode != 0:
        message = "this is not a git repository; the scan reads tracked files and the history"
        raise NotARepositoryError(message)
    return Path(found.stdout.strip())


def tracked_files(root: Path) -> list[str]:
    """Return every file git tracks, relative to the root.

    Raises:
        NotARepositoryError: If git cannot list them.
    """
    listed = git(["ls-files"], root)
    if listed.returncode != 0:
        message = f"git cannot list the tracked files: {listed.stderr.strip()}"
        raise NotARepositoryError(message)
    return [line for line in listed.stdout.splitlines() if line]


def scope_of(root: Path) -> Scope:
    """Return the scope: the project's own and changed files, or every tracked file and why."""
    kit_files_script = Path(__file__).resolve().with_name(KIT_FILES_SCRIPT)
    sorted_files = subprocess.run(  # noqa: S603  fixed arguments, no shell, this interpreter
        [sys.executable, str(kit_files_script), "--json"],
        cwd=root,
        capture_output=True,
        text=True,
        check=False,
    )
    if sorted_files.returncode == 0:
        groups: dict[str, list[str]] = json.loads(sorted_files.stdout)
        paths = sorted(groups.get("own", []) + groups.get("changed", []))
        return Scope(
            paths,
            f"{len(paths)} file(s): {len(groups.get('own', []))} the project's own,"
            f" {len(groups.get('changed', []))} kit file(s) it changed (make kit-files JSON=1;"
            " the kit's unchanged files are proven by the kit's own CI)",
        )
    reason = (sorted_files.stderr or sorted_files.stdout).strip().splitlines()
    first_reason = reason[0] if reason else f"exit {sorted_files.returncode}"
    every_file = tracked_files(root)
    return Scope(
        every_file,
        f"every tracked file, {len(every_file)}, since kit_files.py could not sort them:"
        f" {first_reason}",
    )


def languages_answered(root: Path) -> list[str]:
    """Return the `languages` answer of `.copier-answers.yml`, in its order; [] without one."""
    answers = root / ANSWERS_FILE
    if not answers.is_file():
        return []
    found: list[str] = []
    in_the_list = False
    for line in answers.read_text(encoding="utf-8").splitlines():
        if line.startswith(LANGUAGES_KEY):
            in_the_list = True
            inline = line[len(LANGUAGES_KEY) :].strip().strip("[]")
            found.extend(item.strip().strip("'\"") for item in inline.split(",") if item.strip())
            continue
        if in_the_list and line.startswith("- "):
            found.append(line[2:].strip().strip("'\""))
            continue
        in_the_list = False
    return found


def lock_files(root: Path) -> list[tuple[str, Path]]:
    """Return each tracked lock file's language and folder, sorted by folder."""
    found = [
        (LANGUAGE_BY_LOCK_FILE[Path(tracked).name], root / Path(tracked).parent)
        for tracked in tracked_files(root)
        if Path(tracked).name in LANGUAGE_BY_LOCK_FILE
    ]
    return sorted(found, key=lambda pair: (str(pair[1]), pair[0]))


def languages_of(root: Path, locks: list[tuple[str, Path]]) -> list[str]:
    """Return the languages in scope: the answers' first, then each one a lock file adds."""
    languages = languages_answered(root)
    for language, _ in locks:
        if language not in languages:
            languages.append(language)
    return languages


def shown_folder(folder: Path, root: Path) -> str:
    """Return a folder as said to the owner: relative to the root, `.` for the root itself."""
    relative = os.path.relpath(folder, root)
    return relative if relative != os.curdir else "."


def secrets_step(root: Path, scratch: Path) -> Step:
    """Return the secret scan of the history, with the repository's gitleaks config, if any."""
    config = ["--config", GITLEAKS_CONFIG] if (root / GITLEAKS_CONFIG).is_file() else []
    report = scratch / "gitleaks.json"
    return Step(
        name="secrets",
        tool="gitleaks",
        commands=[
            [
                "gitleaks",
                "git",
                *config,
                "--no-banner",
                "--redact",
                "--report-format",
                "json",
                "--report-path",
                str(report),
                ".",
            ]
        ],
        working_folder=root,
        report=report,
        report_from_stdout=False,
        downloads="nothing: it reads the git history here",
        kind="gitleaks",
    )


def static_analysis_step(root: Path, scratch: Path, languages: list[str], scope: Scope) -> Step:
    """Return the semgrep scan of the scope with the packs of the languages in scope."""
    packs = [pack for language in languages for pack in SEMGREP_PACKS_BY_LANGUAGE.get(language, ())]
    config_words = [
        word for pack in (*packs, *SEMGREP_PACKS_FOR_EVERY_PROJECT) for word in ("--config", pack)
    ]
    report = scratch / "semgrep.json"
    scope_words = [f"\0{path}" for path in scope.paths]
    return Step(
        name="static analysis",
        tool="uvx",
        commands=[
            [
                "uvx",
                "semgrep",
                "scan",
                *config_words,
                "--metrics",
                "off",
                "--json",
                "--output",
                str(report),
                *scope_words,
            ]
        ],
        working_folder=root,
        report=report,
        report_from_stdout=False,
        downloads=(
            "uvx fetches semgrep into the uv cache on first use, and semgrep fetches its rule packs"
            " from semgrep.dev"
        ),
        kind="semgrep",
        skipped=""
        if scope.paths
        else "nothing is in scope: no file of the project's own, no kit file changed",
    )


def dependency_step(language: str, folder: Path, root: Path, scratch: Path) -> Step:
    """Return the dependency audit of one language, run in the folder that holds its lock file."""
    where = shown_folder(folder, root)
    tag = "root" if where == "." else where.replace("/", "-")
    name = f"dependencies ({language}, in {where})"
    if language == "python":
        requirements = scratch / f"requirements-{tag}.txt"
        report = scratch / f"pip-audit-{tag}.json"
        return Step(
            name=name,
            tool="uvx",
            commands=[
                [
                    "uv",
                    "export",
                    "--frozen",
                    "--no-emit-project",
                    "--format",
                    "requirements-txt",
                    "-q",
                    "-o",
                    str(requirements),
                ],
                [
                    "uvx",
                    "pip-audit",
                    "-r",
                    str(requirements),
                    "--disable-pip",
                    "--require-hashes",
                    "--progress-spinner",
                    "off",
                    "--format",
                    "json",
                    "--output",
                    str(report),
                ],
            ],
            working_folder=folder,
            report=report,
            report_from_stdout=False,
            downloads="uvx fetches pip-audit into the uv cache; pip-audit asks PyPI's advisories",
            kind="pip-audit",
        )
    if language == "typescript":
        return Step(
            name=name,
            tool="npm",
            commands=[["npm", "audit", "--json"]],
            working_folder=folder,
            report=scratch / f"npm-audit-{tag}.json",
            report_from_stdout=True,
            downloads="npm asks the npm registry's advisories",
            kind="npm-audit",
        )
    if language == "go":
        return Step(
            name=name,
            tool="govulncheck",
            commands=[["govulncheck", "-json", "./..."]],
            working_folder=folder,
            report=scratch / f"govulncheck-{tag}.json",
            report_from_stdout=True,
            downloads="govulncheck asks the Go vulnerability database",
            kind="govulncheck",
        )
    return Step(
        name=name,
        tool="cargo",
        commands=[["cargo", "audit", "--json"]],
        working_folder=folder,
        report=scratch / f"cargo-audit-{tag}.json",
        report_from_stdout=True,
        downloads="cargo audit fetches the RustSec advisory database",
        kind="cargo-audit",
    )


def steps_of(root: Path, scratch: Path, scope: Scope) -> list[Step]:
    """Return the scan's steps in the skill's order: secrets, static analysis, dependencies."""
    locks = lock_files(root)
    languages = languages_of(root, locks)
    return [
        secrets_step(root, scratch),
        static_analysis_step(root, scratch, languages, scope),
        *(dependency_step(language, folder, root, scratch) for language, folder in locks),
    ]


def plan_lines(root: Path, scratch: Path, scope: Scope, steps: list[Step]) -> list[str]:
    """Return what the owner reads before saying yes: the scope, the languages, each step."""
    locks = lock_files(root)
    languages = languages_of(root, locks)
    lock_words = ", ".join(
        f"{language} ({shown_folder(folder, root)})" for language, folder in locks
    )
    language_line = ", ".join(languages) if languages else "none named"
    lines = [
        f"{PREFIX}scope: {scope.said}",
        f"{PREFIX}languages: {language_line}"
        + (f"; lock files: {lock_words}" if lock_words else "; no lock file is tracked"),
        f"{PREFIX}scratch folder: {scratch}",
    ]
    for number, step in enumerate(steps, start=1):
        installed = shutil.which(step.tool) is not None
        if step.skipped:
            state = f"skipped: {step.skipped}"
        elif installed:
            state = f"downloads: {step.downloads}"
        else:
            state = f"skipped: {step.tool} is not installed; the skill says how"
        lines.append(f"{PREFIX}{number}. {step.name}: {step.shown_commands(len(scope.paths))}")
        lines.append(f"{PREFIX}   {state}")
    return lines


def real_command(command: list[str]) -> list[str]:
    """Return a command with the scope's folded paths unfolded."""
    return [word[1:] if word.startswith("\0") else word for word in command]


def run_step(step: Step) -> str:
    """Run one step's commands in order and return what happened, in one line."""
    exit_codes: list[int] = []
    last_error = ""
    for command in step.commands:
        program, *arguments = real_command(command)
        executable = shutil.which(program)
        if executable is None:
            return f"{step.name}: wrote no report: {program} is not installed"
        if step.report_from_stdout and command is step.commands[-1]:
            with step.report.open("w", encoding="utf-8") as report_file:
                ran = subprocess.run(  # noqa: S603  the scanner's fixed arguments, no shell
                    [executable, *arguments],
                    cwd=step.working_folder,
                    stdout=report_file,
                    stderr=subprocess.PIPE,
                    text=True,
                    check=False,
                )
        else:
            ran = subprocess.run(  # noqa: S603  the scanner's fixed arguments, no shell
                [executable, *arguments],
                cwd=step.working_folder,
                capture_output=True,
                text=True,
                check=False,
            )
        exit_codes.append(ran.returncode)
        if ran.returncode != 0 and ran.stderr:
            last_error = ran.stderr.strip().splitlines()[-1]
    codes = ", ".join(str(code) for code in exit_codes)
    if not step.report.is_file():
        return f"{step.name}: wrote no report (exit {codes}): {last_error or 'no error text'}"
    return f"{step.name}: ran (exit {codes}); {step.report}"


def json_documents(text: str) -> list[object]:
    """Return every JSON document in a text: one, or a stream of them, as govulncheck writes."""
    decoder = json.JSONDecoder()
    documents: list[object] = []
    position = 0
    while position < len(text):
        while position < len(text) and text[position].isspace():
            position += 1
        if position >= len(text):
            break
        document, position = decoder.raw_decode(text, position)
        documents.append(document)
    return documents


def counts_of(kind: str, report_text: str) -> str:
    """Return the counts a report holds, in the scanner's own words for severity."""
    documents = json_documents(report_text)
    first: object = documents[0] if documents else None
    if kind == "gitleaks":
        findings = first if isinstance(first, list) else []
        by_rule = Counter(
            str(finding.get("RuleID", "?")) for finding in findings if isinstance(finding, dict)
        )
        rules = ", ".join(f"{rule} {count}" for rule, count in sorted(by_rule.items()))
        return f"{len(findings)} finding(s)" + (f": {rules}" if rules else "")
    if kind == "semgrep":
        results = first.get("results", []) if isinstance(first, dict) else []
        by_severity = Counter(
            str(result.get("extra", {}).get("severity", "?"))
            for result in results
            if isinstance(result, dict)
        )
        return ", ".join(
            f"{severity} {by_severity.get(severity, 0)}" for severity in SEMGREP_SEVERITIES
        )
    if kind == "pip-audit":
        dependencies = first.get("dependencies", []) if isinstance(first, dict) else []
        vulnerable = [
            dependency
            for dependency in dependencies
            if isinstance(dependency, dict) and dependency.get("vulns")
        ]
        advisory_count = sum(len(dependency["vulns"]) for dependency in vulnerable)
        return f"{len(vulnerable)} vulnerable package(s), {advisory_count} advisor(y/ies)"
    if kind == "npm-audit":
        found = (
            first.get("metadata", {}).get("vulnerabilities", {}) if isinstance(first, dict) else {}
        )
        return ", ".join(f"{severity} {found.get(severity, 0)}" for severity in NPM_SEVERITIES)
    if kind == "govulncheck":
        reached_advisories = {
            str(document["finding"].get("osv", "?"))
            for document in documents
            if isinstance(document, dict) and isinstance(document.get("finding"), dict)
        }
        return f"{len(reached_advisories)} advisor(y/ies) reached"
    vulnerabilities = first.get("vulnerabilities", {}) if isinstance(first, dict) else {}
    warnings = first.get("warnings", {}) if isinstance(first, dict) else {}
    warning_counts = ", ".join(
        f"{kind_name} {len(items)}" for kind_name, items in sorted(warnings.items())
    )
    return f"{vulnerabilities.get('count', 0)} vulnerabilit(y/ies)" + (
        f"; warnings: {warning_counts}" if warning_counts else ""
    )


def run_lines(scratch: Path, steps: list[Step]) -> tuple[list[str], bool]:
    """Run every installed step and return the lines said, and whether every one left a report."""
    scratch.mkdir(parents=True, exist_ok=True)
    lines: list[str] = []
    every_report_read = True
    for step in steps:
        if step.skipped:
            lines.append(f"{PREFIX}{step.name}: skipped, {step.skipped}")
            continue
        if shutil.which(step.tool) is None:
            lines.append(f"{PREFIX}{step.name}: skipped, {step.tool} is not installed")
            continue
        lines.append(f"{PREFIX}{run_step(step)}")
        if not step.report.is_file():
            every_report_read = False
            continue
        try:
            counts = counts_of(step.kind, step.report.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, KeyError, TypeError) as error:
            lines.append(f"{PREFIX}{step.name}: could not read {step.report}: {error}")
            every_report_read = False
            continue
        lines.append(f"{PREFIX}{step.name}: {counts}")
    lines.append(
        f"{PREFIX}reports in {scratch}; each count is a candidate until the code at its location"
        " is read (audit-security, step 4)"
    )
    return lines, every_report_read


def main() -> int:
    """Print the plan, or run it, and say what came of it."""
    parser = argparse.ArgumentParser(
        description="The audit-security skill's scanners, as one command."
    )
    parser.add_argument(
        "--confirm", action="store_true", help="run the scanners; without it, the plan"
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=None,
        help="the scratch folder for the reports ($TMPDIR/security-audit)",
    )
    arguments = parser.parse_args()
    try:
        root = repository_root()
    except NotARepositoryError as error:
        sys.stderr.write(f"{PREFIX}{error}\n")
        return EXIT_NOT_A_REPOSITORY
    given_out: Path | None = arguments.out
    scratch = (
        given_out.resolve()
        if given_out is not None
        else Path(tempfile.gettempdir()) / SCRATCH_FOLDER_NAME
    )
    scope = scope_of(root)
    steps = steps_of(root, scratch, scope)
    if not arguments.confirm:
        lines = [
            *plan_lines(root, scratch, scope, steps),
            f"{PREFIX}nothing was run. To run every step, with the downloads above:"
            f"  {CONFIRM_COMMAND}",
        ]
        sys.stdout.write("".join(f"{line}\n" for line in lines))
        return EXIT_RAN
    lines, every_report_read = run_lines(scratch, steps)
    sys.stdout.write("".join(f"{line}\n" for line in lines))
    return EXIT_RAN if every_report_read else EXIT_A_SCANNER_FAILED


if __name__ == "__main__":
    sys.exit(main())
