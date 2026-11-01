#!/usr/bin/env python3
"""The owner's own words, from this session's transcript: each prompt they typed, with its time.

    scripts/owner_words.py [--since <time>] [--transcript <file>] [--json]

A plan the owner approves is copied word for word, a decision record quotes the owner's reasons as
they gave them, and `align` restates the owner's notes before going on. Until now those words
were quoted from the model's memory of the conversation, which a `/compact` shortens. Claude Code
writes a transcript of each session under its config folder (`projects/<key>/*.jsonl`, the key
this repository's path with every other character a dash); this reads the newest one for this
repository, or the file `--transcript` names, and prints every prompt the owner typed, oldest
first, as `<time>  <text>`, a continuation line indented by two spaces. A message the owner sends
while a turn runs is theirs too: Claude Code keeps it as the attachment of a queued command from a
human, not as a prompt of its own. A tool's result, a record Claude Code adds to a turn, a queued
item no person sent and the model's own turns are not the owner's words and are left out.
`--since <time>` keeps the prompts from that time on; `--json` prints a list of `{typed_at, text}`.

It reads the transcript and nothing else, and changes nothing. Exit 0 with the prompts, 2 when there
is no transcript to read.
"""

from __future__ import annotations

import argparse
import datetime
import json
import sys
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Final

from okf.actor import newest_transcript

EXIT_PRINTED: Final = 0
EXIT_COULD_NOT_RUN: Final = 2
USER_RECORD: Final = "user"
ATTACHMENT_RECORD: Final = "attachment"
QUEUED_COMMAND: Final = "queued_command"
HUMAN_ORIGIN: Final = "human"
META_KEY: Final = "isMeta"
TOOL_RESULT_BLOCK: Final = "tool_result"
TEXT_BLOCK: Final = "text"
TIME_SHOWN: Final = "%Y-%m-%d %H:%M"
CONTINUATION_INDENT: Final = "  "


@dataclass(frozen=True)
class Prompt:
    """One prompt the owner typed: when, as the transcript stamps it, and the text as typed."""

    typed_at: str
    text: str


def text_of(content: object) -> str:
    """Return a record's text: as written, or its text blocks joined; "" for a tool's result."""
    if isinstance(content, str):
        return content.strip()
    if not isinstance(content, list):
        return ""
    blocks = [block for block in content if isinstance(block, dict)]
    if any(block.get("type") == TOOL_RESULT_BLOCK for block in blocks):
        return ""
    texts = [str(block.get(TEXT_BLOCK, "")) for block in blocks if block.get("type") == TEXT_BLOCK]
    return "\n".join(text.strip() for text in texts if text.strip())


def queued_prompt_of(record: dict[object, object]) -> Prompt | None:
    """Return the message the owner sent while a turn ran, kept as a queued command's attachment."""
    attachment = record.get("attachment")
    if not isinstance(attachment, dict) or attachment.get("type") != QUEUED_COMMAND:
        return None
    origin = attachment.get("origin")
    if not isinstance(origin, dict) or origin.get("kind") != HUMAN_ORIGIN:
        return None
    text = str(attachment.get("prompt") or "").strip()
    typed_at = record.get("timestamp")
    if not text or not isinstance(typed_at, str):
        return None
    return Prompt(typed_at, text)


def prompt_of(record: object) -> Prompt | None:
    """Return the prompt a transcript record holds, or None for a record that is not the owner's."""
    if isinstance(record, dict) and record.get("type") == ATTACHMENT_RECORD:
        return queued_prompt_of(record)
    if not isinstance(record, dict) or record.get("type") != USER_RECORD:
        return None
    if record.get(META_KEY) is True:
        return None
    message = record.get("message")
    text = text_of(message.get("content")) if isinstance(message, dict) else ""
    typed_at = record.get("timestamp")
    if not text or not isinstance(typed_at, str):
        return None
    return Prompt(typed_at, text)


def prompts_in(transcript: Path) -> list[Prompt]:
    """Return the owner's prompts in a transcript, oldest first; a line not JSON is skipped."""
    found: list[Prompt] = []
    for line in transcript.read_text(encoding="utf-8", errors="replace").splitlines():
        if not line.strip():
            continue
        try:
            record: object = json.loads(line)
        except json.JSONDecodeError:
            continue
        prompt = prompt_of(record)
        if prompt is not None:
            found.append(prompt)
    return found


def parsed_time(text: str) -> datetime.datetime:
    """Return a time written in ISO 8601, read as UTC when it names no zone."""
    read = datetime.datetime.fromisoformat(text.replace("Z", "+00:00"))
    return read if read.tzinfo is not None else read.replace(tzinfo=datetime.UTC)


def from_then_on(prompts: list[Prompt], since_text: str | None) -> list[Prompt]:
    """Return the prompts at or after a time, or all of them when none is given."""
    if since_text is None:
        return prompts
    since = parsed_time(since_text)
    return [prompt for prompt in prompts if parsed_time(prompt.typed_at) >= since]


def shown(prompt: Prompt) -> str:
    """Return a prompt as printed: its time, two spaces, its text with its later lines indented."""
    when = parsed_time(prompt.typed_at).astimezone(datetime.UTC).strftime(TIME_SHOWN)
    first_line, *more_lines = prompt.text.split("\n")
    rest = "".join(f"\n{CONTINUATION_INDENT}{line}" for line in more_lines)
    return f"{when}  {first_line}{rest}"


def main() -> int:
    """Print the owner's prompts, and say whether a transcript was there to read."""
    parser = argparse.ArgumentParser(
        description="The owner's prompts, from the session's transcript."
    )
    parser.add_argument("--since", help="keep the prompts from this time on (ISO 8601)")
    parser.add_argument(
        "--transcript",
        type=Path,
        help="the transcript to read; the newest of this repository's when left out",
    )
    parser.add_argument(
        "--json", action="store_true", help="print a list of {typed_at, text} instead"
    )
    arguments = parser.parse_args()
    given: Path | None = arguments.transcript
    transcript = given if given is not None else newest_transcript(Path.cwd())
    if transcript is None or not transcript.is_file():
        sys.stderr.write("owner_words: no transcript of a Claude Code session here to read\n")
        return EXIT_COULD_NOT_RUN
    try:
        prompts = from_then_on(prompts_in(transcript), arguments.since)
    except ValueError as error:
        sys.stderr.write(f"owner_words: {error}\n")
        return EXIT_COULD_NOT_RUN
    if arguments.json:
        sys.stdout.write(json.dumps([asdict(prompt) for prompt in prompts], indent=2) + "\n")
        return EXIT_PRINTED
    sys.stdout.write("".join(f"{shown(prompt)}\n" for prompt in prompts))
    sys.stdout.write(f"owner_words: {len(prompts)} prompt(s) in {transcript.name}\n")
    return EXIT_PRINTED


if __name__ == "__main__":
    sys.exit(main())
