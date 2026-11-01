#!/usr/bin/env python3
"""Say whether a pin this project holds has moved: an action, a tool, or a vendored library.

    make pins          (scripts/check_pins.py)
    scripts/check_pins.py --form     offline: every `uses:` is a commit with its version beside it

Every workflow under .github/ names each action by a commit, with its version in a comment;
scripts/install_tools.sh names each tool's version; a library the review page draws with is held
to the version its pin file names (scripts/okf/vendor/). None moves by itself, and nothing else
says when a newer one is out. This reads all three:

    each action           its latest release on GitHub, against the version beside its commit
    each tool             its latest release on GitHub, against the version the installer pins
    each vendored file    its package's latest release on npm, against the version pinned

It changes nothing: moving a pin is a change of its own, made by a person who has read what moved.

`--form` reads no network: it holds every `uses:` line of the workflows to the form itself, a forty
character commit and a `# vX` comment, and names each line in another form; a local action
(`./.github/actions/...`) and a container (`docker://...`) have no release to pin. The gate's lint
group runs it in a project with a GitHub workflow (`scripts/checks.kit.conf`).
On GitHub, .github/workflows/pins.yml runs it every week; a red run is the message. It needs the
network and the standard library alone, so it is never part of the gate. With GITHUB_TOKEN set,
GitHub's API counts the calls against the token.

Exit 0: nothing moved. Exit 1: something moved, one line each. Exit 2: a pin could not be read, or
a source could not be reached.
"""

from __future__ import annotations

import json
import os
import re
import sys
import urllib.error
import urllib.request
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Final

ROOT: Final = Path(__file__).resolve().parents[1]
WORKFLOWS_FOLDER: Final = ROOT / ".github" / "workflows"
ACTIONS_FOLDER: Final = ROOT / ".github" / "actions"
INSTALLER: Final = ROOT / "scripts" / "install_tools.sh"
VENDOR_FOLDER: Final = ROOT / "scripts" / "okf" / "vendor"
VENDOR_FOLDER_SHOWN: Final = "scripts/okf/vendor/"
LATEST_RELEASE_URL: Final = "https://api.github.com/repos/{repository}/releases/latest"
LATEST_PACKAGE_URL: Final = "https://registry.npmjs.org/{package}/latest"
GITHUB_API: Final = "https://api.github.com/"
ACTION_PIN_PATTERN: Final = re.compile(
    r"uses: (?P<action>[\w.-]+/[\w.-]+)[\w./-]*@(?P<commit>[0-9a-f]{40}) +# (?P<version>v[\w.-]+)"
)
# The installer's `GITLEAKS_VERSION=8.28.0`, and the repository each tool's releases come from.
TOOL_PIN_PATTERN: Final = re.compile(
    r"^(?P<tool>[A-Z]+)_VERSION=(?P<version>[\w.-]+)$", re.MULTILINE
)
TOOL_REPOSITORIES: Final = {"GITLEAKS": "gitleaks/gitleaks", "OASDIFF": "oasdiff/oasdiff"}
TAG_PREFIX: Final = "v"
# Every `uses:` line, with what it names; the ones with no release to pin are left alone.
USES_LINE_PATTERN: Final = re.compile(r"^\s*-?\s*uses:\s*(?P<target>\S+)", re.MULTILINE)
UNPINNABLE_TARGET_PREFIXES: Final = ("./", "docker://")
REQUEST_TIMEOUT_SECONDS: Final = 30
EXIT_NOTHING_MOVED: Final = 0
EXIT_MOVED: Final = 1
EXIT_COULD_NOT_RUN: Final = 2
FORM_FLAG: Final = "--form"

Fetch = Callable[[str], bytes]


class CannotCheckError(Exception):
    """A pin could not be read, or a source could not be reached; the message says which."""


@dataclass(frozen=True)
class PinnedAction:
    """One action a workflow runs: its repository, the commit it is held to, and that version."""

    action: str
    commit: str
    version: str


@dataclass(frozen=True)
class PinnedTool:
    """One tool the installer puts on the machine: its name, where its releases are, its version."""

    tool: str
    repository: str
    version: str


def pinned_actions(workflow_texts: Sequence[str]) -> list[PinnedAction]:
    """Return each action the workflows pin, once, in the order of their names."""
    pins = {
        PinnedAction(matched.group("action"), matched.group("commit"), matched.group("version"))
        for workflow_text in workflow_texts
        for matched in ACTION_PIN_PATTERN.finditer(workflow_text)
    }
    return sorted(pins, key=lambda pin: (pin.action, pin.version))


def form_problems(workflow_files: Sequence[Path]) -> list[str]:
    """Return each `uses:` line of the workflows that is not a commit with its version beside it."""
    problems: list[str] = []
    for workflow_file in workflow_files:
        text = workflow_file.read_text(encoding="utf-8")
        for matched in USES_LINE_PATTERN.finditer(text):
            target = matched.group("target")
            if target.startswith(UNPINNABLE_TARGET_PREFIXES):
                continue
            line_text = text[matched.start() : text.find("\n", matched.start())]
            if ACTION_PIN_PATTERN.search(line_text) is None:
                line_number = text.count("\n", 0, matched.start()) + 1
                shown = (
                    workflow_file.relative_to(ROOT)
                    if workflow_file.is_relative_to(ROOT)
                    else workflow_file
                )
                problems.append(f"{shown}:{line_number}: {line_text.strip()}")
    return problems


def pinned_tools(installer_text: str) -> list[PinnedTool]:
    """Return each tool the installer pins whose releases this check knows where to read."""
    return [
        PinnedTool(matched.group("tool").lower(), repository, matched.group("version"))
        for matched in TOOL_PIN_PATTERN.finditer(installer_text)
        for repository in [TOOL_REPOSITORIES.get(matched.group("tool"))]
        if repository is not None
    ]


def latest_release(repository: str, fetch: Fetch) -> str:
    """Return the tag of a repository's latest release on GitHub.

    Raises:
        CannotCheckError: If GitHub does not answer with a release.
    """
    answer: object = json.loads(fetch(LATEST_RELEASE_URL.format(repository=repository)))
    tag_name = answer.get("tag_name") if isinstance(answer, dict) else None
    if not isinstance(tag_name, str):
        message = f"GitHub gave no latest release for {repository}"
        raise CannotCheckError(message)
    return tag_name


def latest_package_version(package: str, fetch: Fetch) -> str:
    """Return the version of a package's latest release on npm.

    Raises:
        CannotCheckError: If npm does not answer with a version.
    """
    answer: object = json.loads(fetch(LATEST_PACKAGE_URL.format(package=package)))
    version = answer.get("version") if isinstance(answer, dict) else None
    if not isinstance(version, str):
        message = f"npm gave no latest release for {package}"
        raise CannotCheckError(message)
    return version


def actions_moved(workflow_texts: Sequence[str], fetch: Fetch) -> list[str]:
    """Return one line for each action whose latest release is not the version pinned."""
    return [
        f"{pin.action} is pinned at {pin.version} ({pin.commit[:12]});"
        f" its latest release is {latest}"
        for pin in pinned_actions(workflow_texts)
        for latest in [latest_release(pin.action, fetch)]
        if latest != pin.version
    ]


def tools_moved(installer_text: str, fetch: Fetch) -> list[str]:
    """Return one line for each tool whose latest release is not the version the installer pins."""
    return [
        f"{pin.tool} is installed at {pin.version} (scripts/install_tools.sh);"
        f" its latest release is {latest}"
        for pin in pinned_tools(installer_text)
        for latest in [latest_release(pin.repository, fetch).removeprefix(TAG_PREFIX)]
        if latest != pin.version
    ]


def vendored_moved(pin_texts: Sequence[str], fetch: Fetch) -> list[str]:
    """Return one line for each vendored library whose package has a newer release.

    Raises:
        CannotCheckError: If a pin file names no package and version, or npm cannot be reached.
    """
    moved: list[str] = []
    for pin_text in pin_texts:
        pin: object = json.loads(pin_text)
        package = pin.get("package") if isinstance(pin, dict) else None
        version = pin.get("version") if isinstance(pin, dict) else None
        if not isinstance(package, str) or not isinstance(version, str):
            message = "a vendored library's pin file names no package and version"
            raise CannotCheckError(message)
        latest = latest_package_version(package, fetch)
        if latest != version:
            moved.append(
                f"{package} is vendored at {version} ({VENDOR_FOLDER_SHOWN});"
                f" its latest release is {latest}"
            )
    return moved


def what_moved(
    workflow_texts: Sequence[str],
    installer_text: str,
    vendored_pin_texts: Sequence[str],
    fetch: Fetch,
) -> list[str]:
    """Return one line for each pin that something newer has passed; none when all are current.

    Raises:
        CannotCheckError: If a pin cannot be read, or a source cannot be reached.
    """
    return [
        *actions_moved(workflow_texts, fetch),
        *tools_moved(installer_text, fetch),
        *vendored_moved(vendored_pin_texts, fetch),
    ]


def fetch_from_the_network(url: str) -> bytes:
    """Return what a URL answers with, sending GITHUB_TOKEN to GitHub's API when it is set.

    Raises:
        CannotCheckError: If the URL cannot be reached or answers with an error.
    """
    token = os.environ.get("GITHUB_TOKEN", "")
    headers = (
        {"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json"}
        if token and url.startswith(GITHUB_API)
        else {}
    )
    request = urllib.request.Request(url, headers=headers)  # noqa: S310  a fixed https address
    try:
        with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:  # noqa: S310  a fixed https address
            body: bytes = response.read()
    except (urllib.error.URLError, TimeoutError) as error:
        message = f"{url} could not be read: {error}"
        raise CannotCheckError(message) from error
    return body


def texts_of(files: Sequence[Path]) -> list[str]:
    """Return the text of each file, in the order given."""
    return [file.read_text(encoding="utf-8") for file in files]


def form_report(workflow_files: Sequence[Path]) -> int:
    """Print each `uses:` line out of form, and say whether every one is pinned by its commit."""
    problems = form_problems(workflow_files)
    if problems:
        sys.stdout.write("".join(f"unpinned: {line}\n" for line in problems))
        sys.stdout.write(
            f"check_pins: {len(problems)} `uses:` line(s) without a forty-character commit and a"
            " `# vX` comment; pin each by its commit, with the version beside it\n"
        )
        return EXIT_MOVED
    sys.stdout.write(
        "check_pins: every `uses:` names a commit, with its version beside it"
        f" ({len(workflow_files)} workflow file(s))\n"
    )
    return EXIT_NOTHING_MOVED


def main() -> int:
    """Print what moved, or with --form what is out of form, and say whether anything is."""
    workflow_files = [
        *sorted(WORKFLOWS_FOLDER.glob("*.yml")),
        *sorted(ACTIONS_FOLDER.glob("*/action.yml")),
    ]
    if FORM_FLAG in sys.argv[1:]:
        return form_report(workflow_files)
    installer_text = INSTALLER.read_text(encoding="utf-8") if INSTALLER.is_file() else ""
    try:
        moved = what_moved(
            texts_of(workflow_files),
            installer_text,
            texts_of(sorted(VENDOR_FOLDER.glob("*.json"))),
            fetch_from_the_network,
        )
    except CannotCheckError as error:
        sys.stderr.write(f"check_pins: {error}\n")
        return EXIT_COULD_NOT_RUN
    if moved:
        sys.stdout.write("".join(f"moved: {line}\n" for line in moved))
        sys.stdout.write(
            f"check_pins: {len(moved)} pin(s) moved; read what changed, then move them\n"
        )
        return EXIT_MOVED
    sys.stdout.write("check_pins: every action, tool and vendored library is current\n")
    return EXIT_NOTHING_MOVED


if __name__ == "__main__":
    sys.exit(main())
