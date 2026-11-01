"""What changed in an item since the owner judged it: the words, from git, for the review page.

The page knows an item changed from its hash and cannot say what. At build time the item's text at
the review's `reviewed_commit` is read from git, and the words that differ are carried to the page
as runs: the same, gone from the earlier text, new in the current one. In a clone without that
commit, or without git, nothing is carried and the badge stands alone.
"""

import difflib
import shutil
import subprocess
from pathlib import Path
from typing import Final

SHOW_COMMAND: Final = "show"
RELATIVE_TO_CURRENT_DIRECTORY: Final = "./"
SAME: Final = "same"
GONE: Final = "gone"
NEW: Final = "new"
EQUAL: Final = "equal"
DELETE: Final = "delete"
INSERT: Final = "insert"
REPLACE: Final = "replace"
KIND_KEY: Final = "kind"
TEXT_KEY: Final = "text"
WORD_SEPARATOR: Final = " "


def text_at_commit(file_path: Path, commit: str) -> str | None:
    """Return a file's text at a commit, from git, or None when git cannot give it.

    None when there is no git, no commit named, no such commit in this clone, or no such file in
    it; the path is read relative to its own directory, so the clone's root need not be known.
    """
    git_executable = shutil.which("git")
    if git_executable is None or not commit:
        return None
    done = subprocess.run(  # noqa: S603  fixed arguments, no shell, the executable is resolved
        [
            git_executable,
            "-C",
            str(file_path.parent),
            SHOW_COMMAND,
            f"{commit}:{RELATIVE_TO_CURRENT_DIRECTORY}{file_path.name}",
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    return done.stdout if done.returncode == 0 else None


def run_of(kind: str, words: list[str]) -> dict[str, str]:
    """Return one run of words as the page carries it."""
    return {KIND_KEY: kind, TEXT_KEY: WORD_SEPARATOR.join(words)}


def runs_of(
    opcode: tuple[str, int, int, int, int], earlier_words: list[str], current_words: list[str]
) -> list[dict[str, str]]:
    """Return the runs one difflib opcode stands for: a replacement is what went and what came."""
    operation, earlier_start, earlier_end, current_start, current_end = opcode
    same = [run_of(SAME, current_words[current_start:current_end])] if operation == EQUAL else []
    gone = (
        [run_of(GONE, earlier_words[earlier_start:earlier_end])]
        if operation in (DELETE, REPLACE)
        else []
    )
    new = (
        [run_of(NEW, current_words[current_start:current_end])]
        if operation in (INSERT, REPLACE)
        else []
    )
    return [*same, *gone, *new]


def word_changes(earlier_text: str, current_text: str) -> list[dict[str, str]]:
    """Return two texts' words as runs: the same, gone from the earlier, new in the current."""
    earlier_words = earlier_text.split()
    current_words = current_text.split()
    matcher = difflib.SequenceMatcher(a=earlier_words, b=current_words, autojunk=False)
    return [
        run
        for opcode in matcher.get_opcodes()
        for run in runs_of(opcode, earlier_words, current_words)
    ]
