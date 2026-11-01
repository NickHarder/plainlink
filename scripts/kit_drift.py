#!/usr/bin/env python3
"""Say whether a newer release of the kit this project was made from is out.

    make kit-drift          (scripts/kit_drift.py)

`.copier-answers.yml` records the kit this project was rendered from: `_src_path`, its source, and
`_commit`, where the kit stood, as `git describe` writes it: a release (`v0.29.0`), a release and
the commits after it (`v0.29.0-3-gabc1234`), or a commit alone where the kit had no tag. This asks
the source for its tags (`git ls-remote --tags`), takes the highest release, and compares:

    at the newest release, or past it     exit 0, one line saying so
    behind it                             exit 1, one line naming both and `make kit-update`
    a commit with no release              exit 0; the newest release is named, nothing else is known
    no answers, no source, or a source    exit 2, with the reason
    that cannot be asked

It changes nothing: `make kit-update` is the change, made after a read of the log between the two
versions. It needs the network and git, and the standard library alone, so it is never part of the
gate. On GitHub, `.github/workflows/pins.yml` runs it every week; a red run is the message.
"""

from __future__ import annotations

import re
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Final

EXIT_CURRENT: Final = 0
EXIT_BEHIND: Final = 1
EXIT_COULD_NOT_TELL: Final = 2

PREFIX: Final = "kit-drift: "
ANSWERS_FILE: Final = ".copier-answers.yml"
ANSWER_LINE_PATTERN: Final = re.compile(
    r"^(?P<key>_commit|_src_path):\s*['\"]?(?P<value>.*?)['\"]?\s*$"
)
# What `git describe --tags` wrote: the release, and the commits after it when there are any.
DESCRIBED_PATTERN: Final = re.compile(
    r"^v?(?P<major>\d+)\.(?P<minor>\d+)\.(?P<patch>\d+)(?:-(?P<after>\d+)-g[0-9a-f]+)?$"
)
TAG_LINE_PATTERN: Final = re.compile(r"refs/tags/v(?P<major>\d+)\.(?P<minor>\d+)\.(?P<patch>\d+)$")
LS_REMOTE_SECONDS: Final = 60

Version = tuple[int, int, int]


class CannotTellError(Exception):
    """Nothing can be said; the message says why."""


@dataclass(frozen=True)
class Rendered:
    """Where the kit stood when this project was rendered: a release, and the commits after it."""

    version: Version | None
    commits_after: int
    described: str


def version_text(version: Version) -> str:
    """Return a version as the kit tags it."""
    return "v" + ".".join(str(part) for part in version)


def answers_of(project: Path) -> tuple[str, str]:
    """Return the kit's source and the commit the answers file records.

    Raises:
        CannotTellError: If there is no answers file, or it records no source or no commit.
    """
    answers_file = project / ANSWERS_FILE
    if not answers_file.is_file():
        message = f"{ANSWERS_FILE} is not here; this folder was not rendered from the kit"
        raise CannotTellError(message)
    found: dict[str, str] = {}
    for line in answers_file.read_text(encoding="utf-8").splitlines():
        matched = ANSWER_LINE_PATTERN.match(line)
        if matched is not None:
            found[matched.group("key")] = matched.group("value")
    if not found.get("_src_path"):
        message = f"{ANSWERS_FILE} records no _src_path: the kit's source is not known"
        raise CannotTellError(message)
    if not found.get("_commit"):
        message = f"{ANSWERS_FILE} records no _commit: rendered from a folder, not a repository"
        raise CannotTellError(message)
    return found["_src_path"], found["_commit"]


def rendered_from(described: str) -> Rendered:
    """Return what `_commit` says: the release, with the commits after it, or a commit alone."""
    matched = DESCRIBED_PATTERN.match(described)
    if matched is None:
        return Rendered(version=None, commits_after=0, described=described)
    version = (
        int(matched.group("major")),
        int(matched.group("minor")),
        int(matched.group("patch")),
    )
    after = matched.group("after")
    return Rendered(version=version, commits_after=int(after) if after else 0, described=described)


# Copier's shorthands for a source, as `copier copy gh:owner/kit` records them in the answers file;
# git reads `gh:owner/kit` as a host named gh, so each is expanded to the address copier reads.
COPIER_SHORTHANDS: Final = {"gh:": "https://github.com/", "gl:": "https://gitlab.com/"}


def remote_address_of(source: str) -> str:
    """Return the address git can ask: a copier shorthand expanded, anything else as recorded."""
    for shorthand, prefix in COPIER_SHORTHANDS.items():
        if source.startswith(shorthand):
            path = source[len(shorthand) :]
            return f"{prefix}{path}" if path.endswith(".git") else f"{prefix}{path}.git"
    return source


def newest_release_of(source: str) -> Version:
    """Ask the kit's source for its tags and return the highest release.

    Raises:
        CannotTellError: If git is missing, the source cannot be asked, or it has no release tag.
    """
    git_executable = shutil.which("git")
    if git_executable is None:
        message = "git is not installed; the kit's tags are read with it"
        raise CannotTellError(message)
    address = remote_address_of(source)
    try:
        listed = subprocess.run(  # noqa: S603  fixed arguments, no shell, the executable is resolved
            [git_executable, "ls-remote", "--tags", "--", address],
            capture_output=True,
            text=True,
            check=False,
            timeout=LS_REMOTE_SECONDS,
        )
    except subprocess.TimeoutExpired as error:
        message = f"the kit's source {address} did not answer in {LS_REMOTE_SECONDS} s"
        raise CannotTellError(message) from error
    if listed.returncode != 0:
        reason = listed.stderr.strip().splitlines()[-1:] or ["no reason given"]
        message = f"the kit's source {address} cannot be asked for its tags: {reason[0]}"
        raise CannotTellError(message)
    releases = [
        (int(found.group("major")), int(found.group("minor")), int(found.group("patch")))
        for line in listed.stdout.splitlines()
        for found in [TAG_LINE_PATTERN.search(line)]
        if found is not None
    ]
    if not releases:
        message = f"the kit's source {source} has no release tag of the form vX.Y.Z"
        raise CannotTellError(message)
    return max(releases)


def verdict(rendered: Rendered, newest: Version) -> tuple[str, int]:
    """Return the line said and the exit code, from where the project stands against the newest."""
    newest_text = version_text(newest)
    if rendered.version is None:
        return (
            f"{PREFIX}this project was rendered from commit {rendered.described}, not a release;"
            f" the kit's newest release is {newest_text}; which is newer is not known from here",
            EXIT_CURRENT,
        )
    rendered_text = version_text(rendered.version)
    if rendered.version < newest:
        return (
            f"{PREFIX}the kit is at {newest_text}; this project was rendered from {rendered_text}."
            " `make kit-update` brings it up, after a read of the log between the two",
            EXIT_BEHIND,
        )
    if rendered.commits_after:
        return (
            f"{PREFIX}this project was rendered {rendered.commits_after} commit(s) after"
            f" {rendered_text}, the kit's newest release",
            EXIT_CURRENT,
        )
    return f"{PREFIX}this project is at the kit's newest release, {rendered_text}", EXIT_CURRENT


def main() -> int:
    """Compare the kit this project was rendered from with its newest release, and say which."""
    try:
        source, described = answers_of(Path.cwd())
        line, code = verdict(rendered_from(described), newest_release_of(source))
    except CannotTellError as error:
        sys.stderr.write(f"{PREFIX}{error}\n")
        return EXIT_COULD_NOT_TELL
    sys.stdout.write(f"{line}\n")
    return code


if __name__ == "__main__":
    sys.exit(main())
