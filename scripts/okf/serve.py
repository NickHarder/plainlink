"""The review page served from the project, so the review lands in `docs/reviews/` by itself.

    scripts/okf_bundle.py serve docs [--evals evals] --owner <id> --state <file> [--port <n>]
                                     [--open] [--foreground | --stop]       (make review)

`make review` starts the server once, in the background, and prints its address; a second `make
review` prints the same address; `make review STOP=1` ends it. The server listens on `127.0.0.1`
alone, at a free port unless one is given, and takes two kinds of request:

    GET /           the page, built from the bundle as it is now (a reload rebuilds it), with the
                    one exception to the page's policy, `connect-src 'self'`, so that the page can
                    post to this address and to nothing else, and with a token in its data
    POST /reviews   the review, as JSON `{"text": "..."}` with the token in the `X-Review-Token`
                    header: written to `<bundle>/reviews/<stamp>.md`, the stamp from this server's
                    clock (a second one in the same minute gets `-2`), the index written, and the
                    path answered as JSON `{"path": "..."}`

A wrong token is refused (403), a body that is not a review (400), and any other path (404).
Nothing but a review is ever written. The token is made when the server starts and lives only in
the page it serves and in this process, so no other page on the machine can write a review here.

The state file (JSON: the pid, the port, the address, the bundle, the start) is how `make review`
knows a server runs: `serve` without `--foreground` reads it, prints a live server's address, or
starts one detached, as this same command with `--foreground`, and prints its address once it
answers. `--stop` ends the server the state file names. A server stops by itself after eight
hours without a request, and removes its state file when it stops.
"""

from __future__ import annotations

import datetime
import json
import os
import secrets
import signal
import socket
import subprocess
import sys
import threading
import time
import webbrowser
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Final

from okf.dashboard import dashboard_page
from okf.documents import read_bundle
from okf.index import write_indexes

EXIT_RAN: Final = 0
EXIT_COULD_NOT_RUN: Final = 2

HOST: Final = "127.0.0.1"
PAGE_PATH: Final = "/"
REVIEWS_PATH: Final = "/reviews"
TOKEN_HEADER: Final = "X-Review-Token"  # noqa: S105  a header's name, not a secret
REVIEWS_DIRECTORY_NAME: Final = "reviews"
STAMP_FORMAT: Final = "%Y-%m-%d-%H%M"
REVIEW_SUFFIX: Final = ".md"
REVIEW_OPENING: Final = "---\n"
REVIEW_TYPE_LINE: Final = "type: Review\n"
TEXT_KEY: Final = "text"
PATH_KEY: Final = "path"
# A review is a few kilobytes; a body this long is not one.
LONGEST_REVIEW_BYTES: Final = 4 * 1024 * 1024
IDLE_SECONDS: Final = 8 * 60 * 60
POLL_SECONDS: Final = 1.0
START_WAIT_SECONDS: Final = 30.0
FOREGROUND_FLAG: Final = "--foreground"
OPEN_FLAG: Final = "--open"
WRITTEN_TIME_FORMAT: Final = "%Y-%m-%dT%H:%M:%SZ"
UNCOMMITTED: Final = "uncommitted"
LOG_SUFFIX: Final = ".log"


class ReviewServer(ThreadingHTTPServer):
    """The server: the bundle it serves, the owner the review is written as, and its token."""

    daemon_threads = True

    def __init__(
        self,
        port: int,
        *,
        bundle_directory: Path,
        evals_directory: Path | None,
        owner_id: str,
        commit: str,
    ) -> None:
        """Bind to the loopback at the port (0 for a free one) and make the token."""
        super().__init__((HOST, port), ReviewHandler)
        self.bundle_directory = bundle_directory
        self.evals_directory = evals_directory
        self.owner_id = owner_id
        self.commit = commit
        self.token = secrets.token_urlsafe(32)
        self.last_request_at = time.monotonic()
        self.write_lock = threading.Lock()

    @property
    def address(self) -> str:
        """Return the address the page is served at."""
        return f"http://{HOST}:{self.server_address[1]}/"

    def touch(self) -> None:
        """Note that a request came, so the idle clock starts again."""
        self.last_request_at = time.monotonic()

    def is_idle(self) -> bool:
        """Say whether no request has come for the idle time."""
        return time.monotonic() - self.last_request_at > IDLE_SECONDS

    def page(self) -> str:
        """Build the page from the bundle as it is now, with this server's token in it."""
        commit = self.commit or current_commit(self.bundle_directory)
        page_text, _item_count = dashboard_page(
            read_bundle(self.bundle_directory),
            self.evals_directory,
            owner_id=self.owner_id,
            commit=commit,
            now=datetime.datetime.now(datetime.UTC),
            serve_token=self.token,
        )
        return page_text

    def write_review(self, text: str) -> Path:
        """Write the review under the bundle's reviews folder, named by this clock, and index."""
        with self.write_lock:
            reviews_directory = self.bundle_directory / REVIEWS_DIRECTORY_NAME
            reviews_directory.mkdir(parents=True, exist_ok=True)
            written = reviews_directory / unused_name(
                reviews_directory, datetime.datetime.now(datetime.UTC)
            )
            written.write_text(text, encoding="utf-8")
            write_indexes(read_bundle(self.bundle_directory))
        return written


def unused_name(reviews_directory: Path, now: datetime.datetime) -> str:
    """Return the stamp's file name, with a count when the minute already has a review."""
    stamp = now.strftime(STAMP_FORMAT)
    candidates = (
        f"{stamp}{REVIEW_SUFFIX}" if count == 1 else f"{stamp}-{count}{REVIEW_SUFFIX}"
        for count in range(1, 1000)
    )
    return next(name for name in candidates if not (reviews_directory / name).exists())


def current_commit(bundle_directory: Path) -> str:
    """Return the short commit the bundle's repository is at, or `uncommitted` without one."""
    done = subprocess.run(  # noqa: S603  fixed arguments, no shell
        ["git", "-C", str(bundle_directory), "rev-parse", "--short", "HEAD"],  # noqa: S607  git from PATH, as the Makefile runs it
        capture_output=True,
        text=True,
        check=False,
    )
    return done.stdout.strip() if done.returncode == 0 and done.stdout.strip() else UNCOMMITTED


def is_a_review(text: object) -> bool:
    """Say whether a posted text is a review concept: frontmatter that says so."""
    if not isinstance(text, str) or not text.startswith(REVIEW_OPENING):
        return False
    frontmatter_end = text.find(f"\n{REVIEW_OPENING}", len(REVIEW_OPENING))
    return frontmatter_end != -1 and REVIEW_TYPE_LINE in text[: frontmatter_end + 1]


class ReviewHandler(BaseHTTPRequestHandler):
    """One request: the page, or a review to write."""

    def review_server(self) -> ReviewServer:
        """Return the server this request came to, typed."""
        if not isinstance(self.server, ReviewServer):
            message = "the handler serves a ReviewServer only"
            raise TypeError(message)
        return self.server

    def send_text(self, status: HTTPStatus, text: str, content_type: str) -> None:
        """Answer with a text, its length and no caching."""
        encoded = text.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(encoded)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(encoded)

    def do_GET(self) -> None:
        """Answer the page at the root, and nothing anywhere else."""
        server = self.review_server()
        server.touch()
        if self.path.split("?", 1)[0] != PAGE_PATH:
            self.send_text(
                HTTPStatus.NOT_FOUND, "Only the page is here.\n", "text/plain; charset=utf-8"
            )
            return
        self.send_text(HTTPStatus.OK, server.page(), "text/html; charset=utf-8")

    def do_POST(self) -> None:
        """Write the review the page posts with the token, and answer its path."""
        server = self.review_server()
        server.touch()
        if self.path != REVIEWS_PATH:
            self.send_text(
                HTTPStatus.NOT_FOUND, "Only a review is taken here.\n", "text/plain; charset=utf-8"
            )
            return
        if not secrets.compare_digest(self.headers.get(TOKEN_HEADER, ""), server.token):
            self.send_text(
                HTTPStatus.FORBIDDEN,
                "The token is not this server's.\n",
                "text/plain; charset=utf-8",
            )
            return
        length_text = self.headers.get("Content-Length", "0")
        length = int(length_text) if length_text.isdigit() else 0
        if length <= 0 or length > LONGEST_REVIEW_BYTES:
            self.send_text(
                HTTPStatus.BAD_REQUEST,
                "A review is a few kilobytes of JSON.\n",
                "text/plain; charset=utf-8",
            )
            return
        try:
            body: object = json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self.send_text(
                HTTPStatus.BAD_REQUEST, "The body is not JSON.\n", "text/plain; charset=utf-8"
            )
            return
        text = body.get(TEXT_KEY) if isinstance(body, dict) else None
        if not is_a_review(text) or not isinstance(text, str):
            self.send_text(
                HTTPStatus.BAD_REQUEST,
                "The text is not a review concept.\n",
                "text/plain; charset=utf-8",
            )
            return
        written = server.write_review(text)
        answer = json.dumps({PATH_KEY: os.path.relpath(written)})
        self.send_text(HTTPStatus.OK, answer, "application/json")

    def log_message(self, format: str, *args: object) -> None:  # noqa: A002  the standard library's own signature
        """Say nothing of each request: the page's owner is the only client."""


def state_of(state_file: Path) -> dict[str, object] | None:
    """Return the state file's content, or None when there is none or it cannot be read."""
    if not state_file.is_file():
        return None
    try:
        loaded: object = json.loads(state_file.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    return loaded if isinstance(loaded, dict) else None


def answers(port: int) -> bool:
    """Say whether something answers on the loopback at the port."""
    try:
        with socket.create_connection((HOST, port), timeout=1):
            return True
    except OSError:
        return False


def is_alive(pid: int) -> bool:
    """Say whether a process with the pid is running."""
    try:
        os.kill(pid, 0)
    except OSError:
        return False
    return True


def running_server(state_file: Path) -> dict[str, object] | None:
    """Return the state of the server the file names when it is alive and answers; else None."""
    state = state_of(state_file)
    if state is None:
        return None
    pid, port = state.get("pid"), state.get("port")
    if isinstance(pid, int) and isinstance(port, int) and is_alive(pid) and answers(port):
        return state
    state_file.unlink(missing_ok=True)
    return None


def write_state(state_file: Path, server: ReviewServer, bundle_directory: Path) -> None:
    """Write the state file for the server that is up."""
    state_file.parent.mkdir(parents=True, exist_ok=True)
    state = {
        "pid": os.getpid(),
        "port": server.server_address[1],
        "address": server.address,
        "bundle": str(bundle_directory.resolve()),
        "started_at": datetime.datetime.now(datetime.UTC).strftime(WRITTEN_TIME_FORMAT),
    }
    state_file.write_text(json.dumps(state, indent=2) + "\n", encoding="utf-8")


def run_in_foreground(
    *,
    bundle_directory: Path,
    evals_directory: Path | None,
    owner_id: str,
    commit: str,
    state_file: Path,
    port: int,
    open_browser: bool,
) -> int:
    """Serve until stopped, idle for the idle time, or told to stop; then remove the state file."""
    server = ReviewServer(
        port,
        bundle_directory=bundle_directory,
        evals_directory=evals_directory,
        owner_id=owner_id,
        commit=commit,
    )
    stop = threading.Event()
    signal.signal(signal.SIGTERM, lambda _signal, _frame: stop.set())
    write_state(state_file, server, bundle_directory)
    sys.stdout.write(f"okf: review: {server.address} (Ctrl-C stops it)\n")
    sys.stdout.flush()
    if open_browser:
        webbrowser.open(server.address)
    serving = threading.Thread(target=server.serve_forever, daemon=True)
    serving.start()
    try:
        while not stop.wait(POLL_SECONDS):
            if server.is_idle():
                break
    except KeyboardInterrupt:
        pass
    server.shutdown()
    server.server_close()
    state_file.unlink(missing_ok=True)
    return EXIT_RAN


def start_in_background(state_file: Path) -> dict[str, object] | None:
    """Start this same command detached, with --foreground, and return its state once it answers."""
    child_arguments = [
        argument for argument in sys.argv[1:] if argument not in (FOREGROUND_FLAG, OPEN_FLAG)
    ]
    state_file.parent.mkdir(parents=True, exist_ok=True)
    log_file = state_file.with_suffix(LOG_SUFFIX)
    with log_file.open("ab") as log:
        subprocess.Popen(  # noqa: S603  this same script, detached; the arguments are its own
            [sys.executable, sys.argv[0], *child_arguments, FOREGROUND_FLAG],
            stdin=subprocess.DEVNULL,
            stdout=log,
            stderr=subprocess.STDOUT,
            start_new_session=True,
        )
    deadline = time.monotonic() + START_WAIT_SECONDS
    while time.monotonic() < deadline:
        state = running_server(state_file)
        if state is not None:
            return state
        time.sleep(0.2)
    return None


def stop_server(state_file: Path) -> int:
    """End the server the state file names, and say so."""
    state = running_server(state_file)
    if state is None:
        sys.stdout.write("okf: review: no server running\n")
        return EXIT_RAN
    pid, address = state.get("pid"), state.get("address")
    if isinstance(pid, int):
        os.kill(pid, signal.SIGTERM)
    deadline = time.monotonic() + START_WAIT_SECONDS
    port = state.get("port")
    while time.monotonic() < deadline and isinstance(port, int) and answers(port):
        time.sleep(0.2)
    state_file.unlink(missing_ok=True)
    sys.stdout.write(f"okf: review: stopped the server at {address}\n")
    return EXIT_RAN


def serve_dashboard(
    bundle_directory: Path,
    evals_directory: Path | None,
    *,
    owner_id: str,
    commit: str,
    state_file: Path,
    port: int,
    open_browser: bool,
    foreground: bool,
    stop: bool,
) -> int:
    """Serve the page, in this process or a detached one, or stop the one that runs."""
    if stop:
        return stop_server(state_file)
    if foreground:
        return run_in_foreground(
            bundle_directory=bundle_directory,
            evals_directory=evals_directory,
            owner_id=owner_id,
            commit=commit,
            state_file=state_file,
            port=port,
            open_browser=open_browser,
        )
    state = running_server(state_file) or start_in_background(state_file)
    if state is None:
        log_file = state_file.with_suffix(LOG_SUFFIX)
        sys.stderr.write(f"okf: review: the server did not start; see {log_file}\n")
        return EXIT_COULD_NOT_RUN
    address = str(state.get("address", ""))
    sys.stdout.write(
        f"okf: review: {address} (make review STOP=1 stops it; reload the page after a change)\n"
    )
    if open_browser:
        webbrowser.open(address)
    return EXIT_RAN
