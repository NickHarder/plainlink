#!/usr/bin/env python3
"""Say whether a web address the documents name still answers.

    make links         (scripts/check_links.py [--root <directory>])

The bundle check holds every link to a file; nothing reads an `https://` address, and one can rot
unnoticed. This reads each address in README.md, HANDOFF.md, AGENTS.md and the bundle under docs/,
asks it once, and reports each that does not answer: a status of 400 or more, or no answer at all.
A reserved name (example.com, .invalid, .test, localhost) is a placeholder, and is left alone.

The repository's own addresses on GitHub (its page, its clone address, a pull request, an issue, a
release, a commit, a file) are asked of GitHub's API with GITHUB_TOKEN: a private repository's pages
answer 404 to anyone not signed in. The repository is GITHUB_REPOSITORY, as a workflow sets it, or
else the one the origin names. Without a token they are not asked, and a note says how many.

It changes nothing. It needs the network and the standard library alone, so it is never part of the
gate; on GitHub, .github/workflows/pins.yml runs it every week beside the pin check, with its token.

Exit 0: every address answers. Exit 1: one or more do not, one line each. Exit 2: no document to
read.
"""

from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request
from collections.abc import Callable, Iterable
from pathlib import Path
from typing import Final

DEFAULT_ROOT: Final = Path(__file__).resolve().parents[1]
TOP_DOCUMENTS: Final = ("README.md", "HANDOFF.md", "AGENTS.md")
BUNDLE_PATTERN: Final = "docs/**/*.md"
ADDRESS_PATTERN: Final = re.compile(r"https?://[^\s<>\"'`)\]}]+")
TRAILING_PUNCTUATION: Final = ".,;:!?"
PLACEHOLDER_HOSTS: Final = re.compile(
    r"^https?://(?:[\w.-]*\.)?(?:example\.(?:com|org|net)|localhost|127\.0\.0\.1)(?::\d+)?(?:/|$)"
    r"|^https?://[\w.-]+\.(?:invalid|test|example|localhost)(?::\d+)?(?:/|$)"
)
REQUEST_TIMEOUT_SECONDS: Final = 20
FIRST_ERROR_STATUS: Final = 400
USER_AGENT: Final = "ai-kit check_links (a document's link, asked once a week)"
GITHUB_ADDRESS: Final = re.compile(
    r"^https://github\.com/(?P<repository>[\w.-]+/[\w.-]+?)(?:\.git)?(?P<page>/[^?#]*)?(?:[?#].*)?$"
)
ORIGIN_REPOSITORY: Final = re.compile(r"[/:](?P<repository>[\w.-]+/[\w.-]+?)(?:\.git)?/?$")
API_ROOT: Final = "https://api.github.com/repos/"
# A page of the repository and the API address that says whether it exists, {0} its first part.
API_PAGES: Final = (
    (re.compile(r"^/pull/(\d+)"), "/pulls/{0}"),
    (re.compile(r"^/issues/(\d+)"), "/issues/{0}"),
    (re.compile(r"^/releases/tag/([^/]+)"), "/releases/tags/{0}"),
    (re.compile(r"^/commit/([0-9a-fA-F]+)"), "/commits/{0}"),
    (re.compile(r"^/(?:blob|tree)/([^/]+)/(.+)"), "/contents/{1}?ref={0}"),
)
EXIT_ALL_ANSWER: Final = 0
EXIT_SOME_DO_NOT: Final = 1
EXIT_COULD_NOT_RUN: Final = 2

# What asking an address gives: its status, or None with the reason it gave nothing.
Ask = Callable[[str], tuple[int | None, str]]


def document_files(root: Path) -> list[Path]:
    """Return the documents to read: the three at the root that exist, and the bundle's."""
    top = [root / name for name in TOP_DOCUMENTS if (root / name).is_file()]
    return [*top, *sorted(path for path in root.glob(BUNDLE_PATTERN) if path.is_file())]


def addresses_in(text: str) -> list[str]:
    """Return each web address the text names, once, in order, its trailing punctuation dropped."""
    found = [
        matched.group(0).rstrip(TRAILING_PUNCTUATION) for matched in ADDRESS_PATTERN.finditer(text)
    ]
    return list(dict.fromkeys(address for address in found if not PLACEHOLDER_HOSTS.match(address)))


def addresses_by_document(documents: Iterable[tuple[str, str]]) -> dict[str, list[str]]:
    """Return each address and the documents that name it, in the order they were read."""
    named: dict[str, list[str]] = {}
    for document_name, text in documents:
        for address in addresses_in(text):
            named.setdefault(address, []).append(document_name)
    return named


def ask_the_network(address: str) -> tuple[int | None, str]:
    """Ask an address once, a HEAD and then a GET when HEAD is refused, and return its status."""
    for method in ("HEAD", "GET"):
        request = urllib.request.Request(address, method=method, headers={"User-Agent": USER_AGENT})  # noqa: S310  an https address the documents name
        try:
            with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:  # noqa: S310  an https address the documents name
                return int(response.status), ""
        except urllib.error.HTTPError as error:
            if method == "HEAD" and error.code in (403, 405):
                continue
            return int(error.code), ""
        except (urllib.error.URLError, TimeoutError, ValueError) as error:
            return None, str(error)
    return None, "no answer"


def api_address(address: str, repository: str) -> str | None:
    """Return the API address that says whether a page of the repository exists; None if not its.

    A page it does not know, such as the repository's Actions tab, is held to the repository itself.
    """
    matched = GITHUB_ADDRESS.match(address)
    if matched is None or matched.group("repository").lower() != repository.lower():
        return None
    page = (matched.group("page") or "").rstrip("/")
    for pattern, api_page in API_PAGES:
        page_matched = pattern.match(page)
        if page_matched is not None:
            return f"{API_ROOT}{repository}{api_page.format(*page_matched.groups())}"
    return f"{API_ROOT}{repository}"


def repository_named(environment: dict[str, str], origin_url: str) -> str | None:
    """Return the repository as owner/name: the run's (GITHUB_REPOSITORY), or else the origin's."""
    from_the_run = environment.get("GITHUB_REPOSITORY", "")
    if from_the_run:
        return from_the_run
    matched = ORIGIN_REPOSITORY.search(origin_url.strip())
    return matched.group("repository") if matched is not None else None


def origin_url(root: Path) -> str:
    """Return the address the repository's origin names, or nothing outside git or without one."""
    try:
        done = subprocess.run(  # noqa: S603  fixed arguments, no shell
            ["git", "-C", str(root), "remote", "get-url", "origin"],  # noqa: S607  git from PATH
            capture_output=True,
            text=True,
            check=False,
            timeout=REQUEST_TIMEOUT_SECONDS,
        )
    except (OSError, subprocess.TimeoutExpired):
        return ""
    return done.stdout if done.returncode == 0 else ""


def split_own(
    named: dict[str, list[str]], repository: str | None
) -> tuple[dict[str, list[str]], dict[str, list[str]]]:
    """Return the addresses that are the repository's own on GitHub, and the others."""
    if repository is None:
        return {}, named
    own = {
        address: names
        for address, names in named.items()
        if api_address(address, repository) is not None
    }
    others = {address: names for address, names in named.items() if address not in own}
    return own, others


def through_the_api(repository: str, ask_the_api: Ask) -> Ask:
    """Return an ask that asks the API about each of the repository's own addresses."""

    def ask(address: str) -> tuple[int | None, str]:
        asked = api_address(address, repository)
        return ask_the_api(asked) if asked is not None else (None, "not the repository's own")

    return ask


def ask_the_api_with(token: str) -> Ask:
    """Return an ask of GitHub's API, signed in with the token."""

    def ask(address: str) -> tuple[int | None, str]:
        headers = {
            "User-Agent": USER_AGENT,
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {token}",
        }
        request = urllib.request.Request(address, headers=headers)  # noqa: S310  GitHub's API
        try:
            with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:  # noqa: S310  GitHub's API
                return int(response.status), ""
        except urllib.error.HTTPError as error:
            return int(error.code), ""
        except (urllib.error.URLError, TimeoutError, ValueError) as error:
            return None, str(error)

    return ask


def not_answering(named: dict[str, list[str]], ask: Ask) -> list[str]:
    """Return one line for each address that does not answer, naming the documents that name it."""
    lines: list[str] = []
    for address, document_names in named.items():
        status, reason = ask(address)
        if status is not None and status < FIRST_ERROR_STATUS:
            continue
        answer = f"answered {status}" if status is not None else f"gave no answer ({reason})"
        lines.append(f"{address} {answer}; named in {', '.join(document_names)}")
    return lines


def main() -> int:
    """Print what does not answer, and say whether anything did not."""
    parser = argparse.ArgumentParser(
        description="Does every web address the documents name answer?"
    )
    parser.add_argument("--root", type=Path, default=DEFAULT_ROOT, help="the repository's root")
    arguments = parser.parse_args()
    files = document_files(arguments.root)
    if not files:
        sys.stderr.write(f"check_links: no document to read under {arguments.root}\n")
        return EXIT_COULD_NOT_RUN
    named = addresses_by_document(
        (file.relative_to(arguments.root).as_posix(), file.read_text(encoding="utf-8"))
        for file in files
    )
    repository = repository_named(dict(os.environ), origin_url(arguments.root))
    own, others = split_own(named, repository)
    rotten_elsewhere = not_answering(others, ask_the_network)
    token = os.environ.get("GITHUB_TOKEN", "")
    rotten_own = (
        not_answering(own, through_the_api(repository, ask_the_api_with(token)))
        if own and repository is not None and token
        else []
    )
    not_asked = len(own) if own and not token else 0
    if not_asked:
        sys.stdout.write(
            f"note: {not_asked} of {repository}'s own address(es) not asked: they are asked of"
            " GitHub's API, and GITHUB_TOKEN is not set\n"
        )
    rotten = [*rotten_elsewhere, *rotten_own]
    asked = len(named) - not_asked
    if rotten:
        sys.stdout.write("".join(f"rotten: {line}\n" for line in rotten))
        sys.stdout.write(f"check_links: {len(rotten)} of {asked} address(es) do not answer\n")
        return EXIT_SOME_DO_NOT
    sys.stdout.write(f"check_links: every address answers ({asked} asked)\n")
    return EXIT_ALL_ANSWER


if __name__ == "__main__":
    sys.exit(main())
