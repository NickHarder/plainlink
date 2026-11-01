#!/usr/bin/env python3
"""Is this machine ready for the project? One report, which never fails.

    make doctor        (scripts/doctor.py)

The gate finds a machine that is not set up one tool at a time, with exit 3. This says it all at
once: Python and uv, the project's virtualenv and the tools in it, the tools the installer puts on
the machine (gitleaks, oasdiff), node when a language layer wants it, the program of each check in
scripts/checks.conf, the git hooks, the index files of the bundle, the env file beside its
example, Claude Code's version against the first that reads a project's AGENTS.md, and any
CLAUDE.md in a folder above the project or inside .claude/, which would switch AGENTS.md off
unseen (the layout rule sees the one in the project itself). Each line says what is there, with
its version, or what is missing and how to get it.
It reads nothing but what it names, never the env file's contents, and changes nothing.

Exit 0 always: the report is the result.
"""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import sys
from collections.abc import Sequence
from pathlib import Path
from typing import Final

ROOT: Final = Path(__file__).resolve().parents[1]
KIT_CONF: Final = ROOT / "scripts" / "kit.conf"
CHECKS_CONF: Final = ROOT / "scripts" / "checks.conf"
HOOKS_FOLDER: Final = ".githooks"
INDEX_NAME: Final = "index.md"
DOCS: Final = ROOT / "docs"
ENV_EXAMPLE: Final = ".env.example"
ENV_FILE: Final = ".env"
PREFIX: Final = "doctor: "
VERSION_PATTERN: Final = re.compile(r"\d+(?:\.\d+)+")
MACHINE_TOOLS: Final = ("gitleaks", "oasdiff")
VENV_TOOLS: Final = ("python", "ruff", "mypy", "pytest")
INSTALL_HINT: Final = "make tools (brew on a Mac)"
BOOTSTRAP_HINT: Final = "make bootstrap"
# The first Claude Code that reads a project's AGENTS.md itself, as install.sh holds it too.
CLAUDE_CODE_MINIMUM: Final = (2, 1, 277)
CLAUDE_CODE_MINIMUM_TEXT: Final = ".".join(str(part) for part in CLAUDE_CODE_MINIMUM)
CLAUDE_CODE_INSTALL: Final = "curl -fsSL https://claude.ai/install.sh | bash"
INSTRUCTION_FILE_NAMES: Final = ("CLAUDE.md", "CLAUDE.local.md")
TOOL_FOLDER: Final = ".claude"
CONF_LINE_PATTERN: Final = re.compile(r"^([A-Z_]+)=(.*)$", re.MULTILINE)
CHECK_LINE_PATTERN: Final = re.compile(r"^(lint|tests)\s+([\w.-]+):\s*(\S+)", re.MULTILINE)
ASSIGNMENT_PATTERN: Final = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*=")
LANGUAGE_DIRECTORY_KEYS: Final = ("TYPESCRIPT_DIR",)


def version_of(command: Sequence[str]) -> str:
    """Return the version a command prints, or nothing when it cannot run or names none."""
    try:
        done = subprocess.run(  # noqa: S603  a fixed command of the machine, asked its version
            list(command), capture_output=True, text=True, check=False, timeout=20
        )
    except (OSError, subprocess.TimeoutExpired):
        return ""
    matched = VERSION_PATTERN.search(f"{done.stdout}\n{done.stderr}")
    return matched.group(0) if matched is not None else ""


def tool_line(name: str, executable: str | None, hint: str) -> str:
    """Return one line on a tool: its path and version when it is there, else how to get it."""
    if executable is None:
        return f"{name}: missing; {hint}"
    version = version_of([executable, "--version"])
    return f"{name} {version} ({executable})" if version else f"{name} ({executable})"


def configuration(text: str) -> dict[str, str]:
    """Return the keys of scripts/kit.conf as it is written."""
    return {
        matched.group(1): matched.group(2).strip() for matched in CONF_LINE_PATTERN.finditer(text)
    }


def venv_lines(service_directory: Path) -> list[str]:
    """Return one line per tool of the project's virtualenv, or one saying there is none."""
    binaries = service_directory / ".venv" / "bin"
    if not (binaries / "python").is_file():
        return [f"virtualenv: none at {service_directory}/.venv; {BOOTSTRAP_HINT}"]
    return [
        tool_line(
            f"venv {tool}",
            str(binaries / tool) if (binaries / tool).is_file() else None,
            BOOTSTRAP_HINT,
        )
        for tool in VENV_TOOLS
    ]


def check_program_lines(checks_text: str) -> list[str]:
    """Return a line per check of scripts/checks.conf whose program is missing, or one for all."""
    missing = [
        f"check {name} ({group}) runs {program}, which is missing;"
        " scripts/checks.conf says how to get it"
        for group, name, program in CHECK_LINE_PATTERN.findall(checks_text)
        if not ASSIGNMENT_PATTERN.match(program) and shutil.which(program) is None
    ]
    return missing or ["checks.conf: every check's program is there"]


def hooks_line() -> str:
    """Return whether the git hooks are on: core.hooksPath names the hooks folder."""
    git_executable = shutil.which("git")
    if git_executable is None:
        return "git: not installed"
    try:
        done = subprocess.run(  # noqa: S603  git, asked one setting
            [git_executable, "-C", str(ROOT), "config", "core.hooksPath"],
            capture_output=True,
            text=True,
            check=False,
        )
    except OSError:
        return "git: not installed"
    hooks_path = done.stdout.strip()
    if hooks_path == HOOKS_FOLDER:
        return "git hooks on (core.hooksPath=.githooks)"
    return f"git hooks off; {BOOTSTRAP_HINT}, or git config core.hooksPath .githooks"


def index_line() -> str:
    """Return whether every directory of the bundle has its index file."""
    directories = (
        [DOCS, *(path for path in DOCS.rglob("*") if path.is_dir())] if DOCS.is_dir() else []
    )
    without = [directory for directory in directories if not (directory / INDEX_NAME).is_file()]
    if not DOCS.is_dir():
        return "docs/: missing"
    if without:
        return f"docs/: {len(without)} director(y/ies) without an index; make docs-index"
    return f"docs/: every directory has its index ({len(directories)})"


def env_line() -> str:
    """Return whether the env file stands beside its example, by name alone."""
    example_there = (ROOT / ENV_EXAMPLE).is_file()
    env_there = (ROOT / ENV_FILE).is_file()
    if not example_there:
        return "env: no example file to copy; nothing to set up"
    return (
        "env: the file is there (never read by the kit)"
        if env_there
        else f"env: copy {ENV_EXAMPLE} and fill it in"
    )


def version_parts(version_text: str) -> tuple[int, ...]:
    """Return a version's numbers, `2.1.292` as (2, 1, 292); nothing when there is no version."""
    matched = VERSION_PATTERN.search(version_text)
    return tuple(int(part) for part in matched.group(0).split(".")) if matched else ()


def claude_code_line() -> str:
    """Return Claude Code's version against the first that reads AGENTS.md, or its absence."""
    executable = shutil.which("claude")
    if executable is None:
        return (
            f"claude: not installed (optional; {CLAUDE_CODE_MINIMUM_TEXT} or later reads a"
            f" project's AGENTS.md); {CLAUDE_CODE_INSTALL}"
        )
    version = version_of([executable, "--version"])
    parts = version_parts(version)
    if not parts:
        return (
            f"claude: there, and its version could not be read; {CLAUDE_CODE_MINIMUM_TEXT} or later"
            " reads AGENTS.md"
        )
    if parts < CLAUDE_CODE_MINIMUM:
        return (
            f"claude {version}: too old to read a project's AGENTS.md, which"
            f" {CLAUDE_CODE_MINIMUM_TEXT} or later does; claude update"
        )
    return f"claude {version} (reads AGENTS.md)"


def instruction_files_around(root: Path) -> list[Path]:
    """Return each CLAUDE.md or CLAUDE.local.md above the project, or in its .claude/."""
    above = [parent / name for parent in root.resolve().parents for name in INSTRUCTION_FILE_NAMES]
    inside = [root / TOOL_FOLDER / name for name in INSTRUCTION_FILE_NAMES]
    return [path for path in [*above, *inside] if path.is_file()]


def instruction_file_lines() -> list[str]:
    """Return whether a CLAUDE.md above the project or in .claude/ would switch AGENTS.md off."""
    found = instruction_files_around(ROOT)
    if not found:
        return [f"CLAUDE.md: none above the project or in {TOOL_FOLDER}/; AGENTS.md is read"]
    return [
        f"CLAUDE.md: {path} switches AGENTS.md off for Claude Code; move its rules into AGENTS.md,"
        " or into ~/.claude/CLAUDE.md for every project, and delete it"
        for path in found
    ]


def report() -> list[str]:
    """Return the report, one line each."""
    conf = configuration(KIT_CONF.read_text(encoding="utf-8")) if KIT_CONF.is_file() else {}
    python_service = conf.get("PYTHON_SERVICE") == "1"
    service_directory = ROOT / conf.get("SERVICE_DIR", ".")
    wants_node = any(key in conf for key in LANGUAGE_DIRECTORY_KEYS)
    checks_text = CHECKS_CONF.read_text(encoding="utf-8") if CHECKS_CONF.is_file() else ""
    return [
        f"python {sys.version.split()[0]} ({sys.executable})",
        tool_line("uv", shutil.which("uv"), "https://docs.astral.sh/uv/ says how to install it"),
        *(
            venv_lines(service_directory)
            if python_service
            else ["virtualenv: none needed (no Python layer)"]
        ),
        *(tool_line(tool, shutil.which(tool), INSTALL_HINT) for tool in MACHINE_TOOLS),
        *(
            [tool_line("node", shutil.which("node"), "the TypeScript layer needs it")]
            if wants_node
            else []
        ),
        *check_program_lines(checks_text),
        hooks_line(),
        index_line(),
        env_line(),
        claude_code_line(),
        *instruction_file_lines(),
    ]


def main() -> int:
    """Print the report; the result is the report, never an exit code."""
    os.chdir(ROOT)
    sys.stdout.write("".join(f"{PREFIX}{line}\n" for line in report()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
