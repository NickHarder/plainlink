#!/usr/bin/env python3
"""The hook after each prompt: "stand by" marks the session until the owner's next prompt.

The owner's rules say: when I say "stand by", wait for my go before the next step, even of a plan I
approved. Until now only discipline held it. Claude Code runs this script after every prompt
(`UserPromptSubmit`, from a project's `.claude/settings.json` and the kit's own) with the prompt
on stdin. A prompt that says "stand by", in any case, leaves a marker in git's folder for the
session, `stand-by-<session id>`, and the next prompt, whatever it says, takes it away: the
owner's next message is their go. While the marker stands, `scripts/guard.py` asks before every
shell command that may write and before every edit of a file; a read passes.

The hook prints one line when it sets the marker, which Claude Code gives the model as context, and
nothing otherwise. Outside a git repository it does nothing. It never fails: a prompt is never
held up by its bookkeeping.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Final

from guard import stand_by_marker

STAND_BY_PATTERN: Final = re.compile(r"\bstand\s+by\b", re.IGNORECASE)
SET_LINE: Final = (
    "stand by: the owner said stand by; until their next message, the guard asks before any"
    " write, and nothing is pushed, committed or changed without their go\n"
)


def says_stand_by(prompt: str) -> bool:
    """Say whether the prompt holds the two words, in any case and spacing."""
    return STAND_BY_PATTERN.search(prompt) is not None


def main() -> int:
    """Set or clear the session's marker from the prompt on stdin, and say so when it is set."""
    try:
        given: object = json.loads(sys.stdin.read())
    except (json.JSONDecodeError, OSError):
        return 0
    if not isinstance(given, dict):
        return 0
    prompt = given.get("prompt")
    session_id = given.get("session_id")
    cwd = given.get("cwd")
    if not isinstance(prompt, str) or not isinstance(session_id, str) or not isinstance(cwd, str):
        return 0
    marker = stand_by_marker(Path(cwd), session_id)
    if marker is None:
        return 0
    if says_stand_by(prompt):
        marker.parent.mkdir(parents=True, exist_ok=True)
        marker.write_text(prompt, encoding="utf-8")
        sys.stdout.write(SET_LINE)
    else:
        marker.unlink(missing_ok=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
