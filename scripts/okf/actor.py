"""Who is writing: the actor of this session, read from Claude Code's own transcript.

`generated.by` names who wrote a concept's text, as `<producer>/<version>`, `human:<id>` or
`process:<id>`. Typed by hand it comes out in several shapes; read from the session it is one.
Claude Code writes a transcript of each session under its config folder, `projects/<key>/`, where
the key is the working directory with every other character a dash, and stamps each record with
the CLI's version and each assistant record with the model. The actor is `claude-code/<version>`
from the newest transcript of this repository: the CLI's version by default, the model when the
owner picks it (`ACTOR_FIELD`). Without a transcript there is no actor, and `--by` is given.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
from pathlib import Path
from typing import Final

CONFIG_DIR_VARIABLE: Final = "CLAUDE_CONFIG_DIR"
DEFAULT_CONFIG_DIR: Final = "~/.claude"
PROJECTS_FOLDER: Final = "projects"
TRANSCRIPT_SUFFIX: Final = ".jsonl"
PRODUCER: Final = "claude-code"
# What names the version in `claude-code/<version>`: "version", the CLI's, or "model", the model.
ACTOR_FIELD: Final = "version"
MODEL_FIELD: Final = "model"
ASSISTANT_RECORD: Final = "assistant"


def project_key(directory: Path) -> str:
    """Return the folder Claude Code names a project by: its path, every other character a dash."""
    return re.sub(r"[^A-Za-z0-9]", "-", str(directory))


def config_home() -> Path:
    """Return Claude Code's config folder: the variable when set, else the default."""
    return Path(os.environ.get(CONFIG_DIR_VARIABLE) or DEFAULT_CONFIG_DIR).expanduser()


def session_directory(directory: Path) -> Path:
    """Return the directory a session here is keyed by: the repository's root, else this one."""
    git_executable = shutil.which("git")
    if git_executable is None:
        return directory
    try:
        done = subprocess.run(  # noqa: S603  git, asked one path, no shell
            [git_executable, "-C", str(directory), "rev-parse", "--show-toplevel"],
            capture_output=True,
            text=True,
            check=False,
        )
    except OSError:
        return directory
    root_text = done.stdout.strip()
    return Path(root_text) if done.returncode == 0 and root_text else directory


def newest_transcript(directory: Path) -> Path | None:
    """Return the transcript last written to among this repository's sessions, or none."""
    folder = config_home() / PROJECTS_FOLDER / project_key(session_directory(directory))
    if not folder.is_dir():
        return None
    transcripts = [path for path in folder.glob(f"*{TRANSCRIPT_SUFFIX}") if path.is_file()]
    return max(transcripts, key=lambda path: path.stat().st_mtime, default=None)


def field_of(record: object, field: str) -> str:
    """Return the field a transcript record carries: the CLI's version, or an assistant's model."""
    if not isinstance(record, dict):
        return ""
    if field == MODEL_FIELD:
        message = record.get("message") if record.get("type") == ASSISTANT_RECORD else None
        model = message.get(MODEL_FIELD) if isinstance(message, dict) else None
        return str(model) if isinstance(model, str) else ""
    version = record.get(field)
    return str(version) if isinstance(version, str) else ""


def last_value_of(transcript: Path, field: str) -> str:
    """Return the field's value in the last record that carries it, or nothing."""
    found = ""
    with transcript.open(encoding="utf-8", errors="replace") as lines:
        for line in lines:
            try:
                record: object = json.loads(line)
            except json.JSONDecodeError:
                continue
            value = field_of(record, field)
            if value:
                found = value
    return found


def session_actor(directory: Path) -> str | None:
    """Return this session's actor, `claude-code/<version>`, from its transcript; else none."""
    transcript = newest_transcript(directory)
    if transcript is None:
        return None
    value = last_value_of(transcript, ACTOR_FIELD)
    return f"{PRODUCER}/{value}" if value else None
