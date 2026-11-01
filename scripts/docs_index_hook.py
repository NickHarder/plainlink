#!/usr/bin/env python3
"""The hook after an edit under `docs/`: the index files follow, and the touch is said, not done.

A document edit left two things to the model: `make docs-index`, so that the index files say what
the bundle holds, and the concept's `generated` stamp; a forgotten index made the Stop hook red a
turn later. Claude Code runs this script after every `Write`, `Edit` or `NotebookEdit` call
(`PostToolUse` in a project's `.claude/settings.json` and the kit's). For a Markdown file under
the repository's `docs/`, other than an index file or the log, it runs `scripts/okf_bundle.py index
docs` and says so as `additionalContext`, with the `make docs-touch` command for when the change
holds. It does not touch: a touch also clears a drift note, which says that a source changed after
the concept, and only a reading clears that. The owner may decide otherwise.

The hook never fails: an index that could not be written is said, and the edit stands.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Final

HOOK_EVENT: Final = "PostToolUse"
EDIT_TOOLS: Final = frozenset({"Write", "Edit", "NotebookEdit"})
DOCS: Final = "docs"
MARKDOWN_SUFFIX: Final = ".md"
NOT_A_CONCEPT: Final = frozenset({"index.md", "log.md"})
BUNDLE_SCRIPT: Final = Path(__file__).resolve().parent / "okf_bundle.py"
NO_BYTECODE_VARIABLE: Final = "PYTHONDONTWRITEBYTECODE"
WRITTEN: Final = (
    "docs: the index files are rewritten after the edit of {concept} (`okf_bundle.py index`)."
    " When the change holds against the concept's sources, `make docs-touch DOC={concept}` sets"
    " its `generated`; this hook does not, since a touch also clears a drift note."
)
NOT_WRITTEN: Final = (
    "docs: the index files could not be rewritten after the edit of {concept}: {reason}"
)


def repository_root(cwd: Path) -> Path | None:
    """Return the repository's root, or None outside one."""
    git_executable = shutil.which("git")
    if git_executable is None:
        return None
    done = subprocess.run(  # noqa: S603  fixed arguments, no shell, the executable is resolved
        [git_executable, "-C", str(cwd), "rev-parse", "--show-toplevel"],
        capture_output=True,
        text=True,
        check=False,
    )
    return Path(done.stdout.strip()) if done.returncode == 0 and done.stdout.strip() else None


def edited_concept(call: dict[str, object], root: Path) -> str:
    """Return the edited concept's path from the root; "" when the edit is not of a concept."""
    tool_input = call.get("tool_input")
    file_path = tool_input.get("file_path") if isinstance(tool_input, dict) else None
    if call.get("tool_name") not in EDIT_TOOLS or not isinstance(file_path, str):
        return ""
    edited = Path(file_path)
    resolved = edited if edited.is_absolute() else root / edited
    docs = (root / DOCS).resolve()
    if not resolved.resolve().is_relative_to(docs):
        return ""
    if resolved.suffix != MARKDOWN_SUFFIX or resolved.name in NOT_A_CONCEPT:
        return ""
    return resolved.resolve().relative_to(root.resolve()).as_posix()


def index_written(root: Path) -> str:
    """Rewrite the index files and return "" when that worked, else why not."""
    # The bundle check runs by its own shebang, `uv run --script`, which brings its PyYAML: this
    # hook's interpreter is the system's and may have none.
    done = subprocess.run(  # noqa: S603  the project's own script, no shell
        [str(BUNDLE_SCRIPT), "index", DOCS],
        cwd=root,
        env={**os.environ, NO_BYTECODE_VARIABLE: "1"},
        capture_output=True,
        text=True,
        check=False,
    )
    if done.returncode == 0:
        return ""
    lines = [line for line in (done.stderr + done.stdout).splitlines() if line.strip()]
    return lines[-1].strip() if lines else f"exit {done.returncode}"


def context_for(call: dict[str, object]) -> str:
    """Return what the model is told after this edit; "" when the edit is not of a concept."""
    cwd = call.get("cwd")
    if not isinstance(cwd, str):
        return ""
    root = repository_root(Path(cwd))
    if root is None:
        return ""
    concept = edited_concept(call, root)
    if not concept:
        return ""
    reason = index_written(root)
    if reason:
        return NOT_WRITTEN.format(concept=concept, reason=reason)
    return WRITTEN.format(concept=concept)


def main() -> int:
    """Read the call from stdin; after an edit of a concept, rewrite the index files and say so."""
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
