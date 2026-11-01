#!/usr/bin/env python3
"""The hook before the first edit of a language's file in a session: its rules, as context.

A project's language rules live in `docs/rules/<language>-conventions.md`, and `AGENTS.md` sends an
agent there before it writes a file of that language; until now nothing made sure it went. Claude
Code runs this script before every `Write`, `Edit` or `NotebookEdit` call (`PreToolUse` in a
project's `.claude/settings.json`). For a `.py`, `.ts`, `.tsx`, `.go` or `.rs` file whose rules the
project has, the first call of the session for that language answers with the rules as
`additionalContext`, which Claude Code gives the model beside the edit's result, and leaves a
marker in git's folder, `rules-shown-<session id>-<language>`, so the second call says nothing.

The hook never blocks an edit and never fails: an edit is never held up by its bookkeeping.
Outside a git repository, or without the rules file, it says nothing.
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Final

HOOK_EVENT: Final = "PreToolUse"
EDIT_TOOLS: Final = frozenset({"Write", "Edit", "NotebookEdit"})
LANGUAGE_BY_SUFFIX: Final = {
    ".py": "python",
    ".ts": "typescript",
    ".tsx": "typescript",
    ".go": "go",
    ".rs": "rust",
}
RULES_DIRECTORY: Final = "docs/rules"
RULES_SUFFIX: Final = "-conventions.md"
MARKER_PREFIX: Final = "rules-shown-"
LEAD: Final = (
    "rules: the first edit of a {language} file in this session; the project's rules for it,"
    " {rules}, which AGENTS.md says to read first:\n\n"
)


def git_path(cwd: Path, *arguments: str) -> str:
    """Return what `git rev-parse` prints for the arguments, or "" outside a repository."""
    git_executable = shutil.which("git")
    if git_executable is None:
        return ""
    done = subprocess.run(  # noqa: S603  fixed arguments, no shell, the executable is resolved
        [git_executable, "-C", str(cwd), "rev-parse", *arguments],
        capture_output=True,
        text=True,
        check=False,
    )
    return done.stdout.strip() if done.returncode == 0 else ""


def marker_name(session_id: str, language: str) -> str:
    """Return the marker's file name: the session's id as a file name, and the language."""
    safe_session = "".join(char if char.isalnum() or char in "-_" else "_" for char in session_id)
    return f"{MARKER_PREFIX}{safe_session or 'unknown'}-{language}"


def edited_language(call: dict[str, object]) -> str | None:
    """Return the language of the file an edit call is about, or None for another call or file."""
    tool_input = call.get("tool_input")
    file_path = tool_input.get("file_path") if isinstance(tool_input, dict) else None
    if call.get("tool_name") not in EDIT_TOOLS or not isinstance(file_path, str):
        return None
    return LANGUAGE_BY_SUFFIX.get(Path(file_path).suffix.lower())


def marker_file(cwd: Path, session_id: str, language: str) -> Path | None:
    """Return the session's marker for the language in git's folder; None outside a repository."""
    marker_text = git_path(cwd, "--git-path", marker_name(session_id, language))
    if not marker_text:
        return None
    marker = Path(marker_text)
    return marker if marker.is_absolute() else cwd / marker


def context_for(call: dict[str, object]) -> str:
    """Return the rules to add as context before this edit, or "" when there are none to add."""
    language = edited_language(call)
    session_id = call.get("session_id")
    cwd = call.get("cwd")
    if language is None or not isinstance(session_id, str) or not isinstance(cwd, str):
        return ""
    root_text = git_path(Path(cwd), "--show-toplevel")
    rules_name = f"{language}{RULES_SUFFIX}"
    rules = Path(root_text) / RULES_DIRECTORY / rules_name if root_text else None
    marker = marker_file(Path(cwd), session_id, language)
    if rules is None or not rules.is_file() or marker is None or marker.is_file():
        return ""
    marker.parent.mkdir(parents=True, exist_ok=True)
    marker.write_text(str(call.get("tool_input")), encoding="utf-8")
    rules_relative = rules.relative_to(Path(root_text)).as_posix()
    return LEAD.format(language=language, rules=rules_relative) + rules.read_text(encoding="utf-8")


def main() -> int:
    """Read the tool call from stdin and add the language's rules once a session."""
    try:
        call: object = json.loads(sys.stdin.read())
        context = context_for(call) if isinstance(call, dict) else ""
    except (json.JSONDecodeError, OSError, ValueError):
        return 0
    if context:
        answer = {"hookSpecificOutput": {"hookEventName": HOOK_EVENT, "additionalContext": context}}
        sys.stdout.write(json.dumps(answer) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
