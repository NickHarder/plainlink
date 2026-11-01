"""A source that changed after the concept drawn from it: a note, never a finding (OKF 0.2, 5.1).

A concept that describes code names those files in `sources`, by a path from the concept's own
directory, such as `../src/<module>/config.py`. The format records when a source last changed
(`last_modified`); nothing writes it here, because a date written into the file would go stale with
the file. It is read from git instead, each time:

    the last commit of a source is newer than the concept   the code may no longer be what the
                                                            concept says it is
    a source the concept names as a file is not there      what it says of that file has nothing
                                                            behind it

A concept is as new as the latest of three times: `generated.at`, the owner's last approval, and
its own last commit. The third keeps a concept and its code changed in one commit from being
noted. Only files outside the bundle are compared, never a folder, an address or a description of
what was read. A concept drawn from another concept is held by that one's approval, and a source in
the bundle that only grows, such as a list of reasons, would otherwise flag all that cite it.
Outside a git repository, with no git, or for a file git does not track, nothing is compared: a
note that cannot be sure is not given. In a shallow clone, as CI makes unless told `fetch-depth: 0`,
the history is cut at the clone's oldest commits, which hold every file as if they had written it:
a source and a concept whose last visible commits are both at the cut cannot be compared, and the
concept gets a note saying that drift is not read; every other pair compares as on a machine, since
a change inside the window is seen and one before it cannot be newer than a commit inside it.
"""

import datetime
import functools
import os
import re
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path
from typing import Final

from okf.documents import Bundle, Document
from okf.findings import Note
from okf.policy import EXTERNAL_TARGET_PATTERN, linked_path, resolved_path
from okf.trust import (
    RESOURCE_KEY,
    SOURCES_KEY,
    generated_time,
    time_of,
    verification_events,
)

PATH_SEPARATOR: Final = "/"
WHITESPACE_PATTERN: Final = re.compile(r"\s")
LAST_COMMIT_COMMAND: Final = ("log", "-1", "--format=%cI %H", "--")
SHALLOW_FILE_COMMAND: Final = ("rev-parse", "--git-path", "shallow")


@dataclass(frozen=True)
class WrittenTime:
    """A time a concept was written, approved or committed at: as an instant, and as said."""

    time: datetime.datetime
    said: str
    # Whether the time is of a commit at the cut of a shallow clone, which may not be the real one.
    at_the_cut: bool = False


@dataclass(frozen=True)
class LastCommit:
    """The last commit that changed a file: when, which, and whether it is a shallow clone's cut."""

    time: datetime.datetime
    sha: str
    at_the_cut: bool


def is_a_file_path(resource: str) -> bool:
    """Return whether a source's `resource` names a file: a path, not an address or a description.

    A path has a separator and no space. A description of what was read, such as "every order
    placed in September", has spaces, and an address has a scheme.
    """
    return (
        PATH_SEPARATOR in resource
        and WHITESPACE_PATTERN.search(resource) is None
        and EXTERNAL_TARGET_PATTERN.match(resource) is None
    )


@functools.cache
def commits_at_the_cut(directory: Path) -> frozenset[str]:
    """Return the commits where a shallow clone's history is cut; none in a whole clone."""
    git_executable = shutil.which("git")
    if git_executable is None:
        return frozenset()
    done = subprocess.run(  # noqa: S603  fixed arguments, no shell, the executable is resolved
        [git_executable, "-C", str(directory), *SHALLOW_FILE_COMMAND],
        capture_output=True,
        text=True,
        check=False,
    )
    shallow_file = (
        Path(done.stdout.strip()) if done.returncode == 0 and done.stdout.strip() else None
    )
    if shallow_file is None:
        return frozenset()
    listed = shallow_file if shallow_file.is_absolute() else directory / shallow_file
    if not listed.is_file():
        return frozenset()
    return frozenset(
        line.strip() for line in listed.read_text(encoding="utf-8").splitlines() if line.strip()
    )


@functools.cache
def last_commit(file_path: Path) -> LastCommit | None:
    """Return the last commit that changed a file, or None when git cannot say."""
    git_executable = shutil.which("git")
    if git_executable is None:
        return None
    done = subprocess.run(  # noqa: S603  fixed arguments, no shell, the executable is resolved
        [git_executable, "-C", str(file_path.parent), *LAST_COMMIT_COMMAND, file_path.name],
        capture_output=True,
        text=True,
        check=False,
    )
    time_text, _, sha = done.stdout.strip().partition(" ")
    time = time_of(time_text) if done.returncode == 0 else None
    if time is None:
        return None
    return LastCommit(time, sha, sha in commits_at_the_cut(file_path.parent))


def forget_commits() -> None:
    """Forget the commits read so far, so that a process that lives on reads them again.

    The review server builds the page again on each reload, in one process, for hours; a commit
    made since its first build would otherwise go unseen.
    """
    last_commit.cache_clear()
    commits_at_the_cut.cache_clear()


def last_commit_time(file_path: Path) -> datetime.datetime | None:
    """Return when the last commit that changed a file was made, or None when git cannot say."""
    found = last_commit(file_path)
    return found.time if found is not None else None


def times_written(document: Document) -> list[WrittenTime]:
    """Return when a concept says it was written and approved, and when it was last committed."""
    written_time = generated_time(document)
    committed = last_commit(document.path.resolve())
    return [
        *(
            [WrittenTime(written_time, f"written {written_time.isoformat()}")]
            if written_time
            else []
        ),
        *(
            WrittenTime(event.time, f"approved {event.time_text}")
            for event in verification_events(document)
            if event.is_by_a_person
        ),
        *(
            [
                WrittenTime(
                    committed.time, f"committed {committed.time.isoformat()}", committed.at_the_cut
                )
            ]
            if committed
            else []
        ),
    ]


def named_files(bundle: Bundle, document: Document) -> list[tuple[str, Path]]:
    """Return each source of a concept that names a file outside the bundle: as written, on disk."""
    sources = document.fields.get(SOURCES_KEY)
    resources = [
        source.get(RESOURCE_KEY)
        for source in (sources if isinstance(sources, list) else [])
        if isinstance(source, dict)
    ]
    bundle_directory = bundle.directory.resolve()
    return [
        (resource, source_path)
        for resource in resources
        if isinstance(resource, str) and is_a_file_path(resource)
        for linked in [linked_path(bundle.directory, document, resource)]
        for source_path in [resolved_path(linked) if linked is not None else None]
        if source_path is not None and not source_path.is_relative_to(bundle_directory)
    ]


def log_command(source_path: Path, written_at: datetime.datetime) -> str:
    """Return the git log command for a source's commits after a time, from where the check runs.

    git's --since takes the commit at the time itself too; the concept's own commit is not drift,
    so the command starts one second later, as the note counts a change strictly after the write.
    """
    after = written_at + datetime.timedelta(seconds=1)
    shown = Path(os.path.relpath(source_path, Path.cwd())).as_posix()
    return f"git log --oneline --since={after.isoformat()} -- {shown}"


def drift_notes(bundle: Bundle, document: Document) -> list[Note]:
    """Return a note for each file a concept is drawn from that changed after it, or is gone."""
    if document.frontmatter_problem is not None:
        return []
    line_number = document.line_number_of(SOURCES_KEY)
    files = named_files(bundle, document)
    gone = [
        Note(
            document.path,
            line_number,
            f"the source `{resource}` is not there; check what this concept says of it",
        )
        for resource, source_path in files
        if not source_path.exists()
    ]
    written = times_written(document)
    if not written:
        return gone
    newest = max(written, key=lambda written_time: written_time.time)
    last_commits = [
        (resource, source_path, last_commit(source_path))
        for resource, source_path in files
        if source_path.is_file()
    ]
    # Both last commits at a shallow clone's cut: neither time is the real one; nothing is known.
    not_read = [
        resource
        for resource, _, found in last_commits
        if found is not None and found.at_the_cut and newest.at_the_cut
    ]
    cut = (
        [
            Note(
                document.path,
                line_number,
                "a shallow clone cuts the history of this concept and of"
                f" {', '.join(f'`{resource}`' for resource in not_read)}, so whether the source"
                " changed after it is not read; a checkout with the whole history (fetch-depth 0"
                " in CI) reads it",
            )
        ]
        if not_read
        else []
    )
    changed = [
        Note(
            document.path,
            line_number,
            f"the source `{resource}` changed in a commit of {found.time.isoformat()}, after this"
            f" concept was last {newest.said}; check it still holds"
            f" (`{log_command(source_path, newest.time)}` lists the commits)",
        )
        for resource, source_path, found in last_commits
        if found is not None and resource not in not_read and found.time > newest.time
    ]
    return [*gone, *cut, *changed]
