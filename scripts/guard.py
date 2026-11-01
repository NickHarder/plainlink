#!/usr/bin/env python3
"""Refuse the shell commands the owner's rules forbid, before Claude Code runs them.

    scripts/guard.py     (before every Bash call: PreToolUse in .claude/settings.json)

Two of the owner's rules are "never" rules, and a hook holds them rather than the model's memory:

    an agent never reads a `.env`   a command that names `.env` or `.env.<anything>` is
                                    refused, except `.env.example`, which names the keys only
    nobody force-pushes             `git push` with `--force`, `-f`, `--force-with-lease`,
                                    `--mirror` or a `+refspec` is refused, however git is called

The `Read` deny rules in `.claude/settings.json` cover only Claude Code's own file tools, so
`cat .env` through Bash passes them; this hook reads the whole command text instead. A command run
by `bash -c '...'` is read too. It cannot see what a glob (`cat .e*`) or a variable expands to: for
that, the owner turns on Claude Code's sandbox.

Text that is only written somewhere may name an env file, since writing it reads nothing: the body
of a heredoc with a quoted delimiter that `cat` or `tee` writes to a file, or that `git commit -m
"$(cat <<'EOF' ...)"` takes as its message; the arguments of `echo` or `printf` sent to a file; and
a commit message. Any of these holding `$(` or a backtick is read like any other text, and so is
everything that runs, a heredoc fed to `python` or piped to `bash` included: it could open the file.
In a command with a pipe or a process substitution (`>(...)`), no text counts as only written.

The owner's "ask first" rules are held the same way, with the answer ask: Claude Code shows the
owner the command and the rule, and the command runs on their yes.

    a push, a tag or a deploy      `git push`; `git tag` that makes or deletes one (a listing
                                   passes); `make deploy…`; `gh release create`
    an approval                    `make docs-approve`, `docs-reopen`, `demo-approve`, `demo-reopen`
    a paid run                     `make demo-voice CONFIRM=1`, `make evals-record CONFIRM=1`;
                                   a run with `--mode record`
    an install on the machine      `make tools`, `make kit-update`, `make security-scan CONFIRM=1`
                                   (the downloads its plan names); `brew`, `apt`, `apt-get`,
                                   `pipx`, `cargo`, `go` and `uv tool` install; `npm install -g`

In Claude Code's cloud (`CLAUDE_CODE_REMOTE=true`) a push that names neither `main` nor `master`
is the session's own branch, which the owner gave it to push: it passes.

"When I say stand by, wait for my go" is held with a marker: `scripts/stand_by.py`, the hook after
each prompt, leaves `stand-by-<session id>` in git's folder when the prompt says "stand by" and
takes it away at the next prompt. While it stands, this hook asks before every shell command that
may write (anything but a listed reader: `ls`, `cat`, `grep`, `git status`, `git log`, `git diff`,
`make status`, `make blockers` and the like, with no output sent to a file) and before every
`Write`, `Edit` or `NotebookEdit` call, for which the settings run it too.

Any other command, and any other tool, passes untouched: the hook prints nothing. A refused
command gets the answer deny, with the reason. When its own check fails, the answer is ask, naming
the error: Claude Code lets a call go on after any exit but 2, so a crash would let the command
through.
"""

from __future__ import annotations

import itertools
import json
import os
import re
import shlex
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Final

HOOK_EVENT: Final = "PreToolUse"
SHELL_TOOL: Final = "Bash"
EDIT_TOOLS: Final = frozenset({"Write", "Edit", "NotebookEdit"})
# The owner's "stand by": the marker scripts/stand_by.py leaves in git's folder for the session.
STAND_BY_MARKER_PREFIX: Final = "stand-by-"
MARKER_NAME_PATTERN: Final = re.compile(r"[^A-Za-z0-9_-]")
STAND_BY_REASON: Final = (
    "guard: the owner said stand by; this {what} may change something, and nothing changes before"
    " their go: wait for their next message"
)
# What passes while the owner's stand by holds: readers, with nothing sent to a file.
READ_ONLY_PROGRAMS: Final = frozenset(
    {
        "ls",
        "cat",
        "head",
        "tail",
        "grep",
        "rg",
        "find",
        "wc",
        "pwd",
        "echo",
        "printf",
        "which",
        "type",
        "stat",
        "file",
        "tree",
        "diff",
        "true",
        "test",
        "[",
        "date",
        "env",
        "printenv",
    }
)
READ_ONLY_GIT_SUBCOMMANDS: Final = frozenset(
    {"status", "log", "diff", "show", "rev-parse", "ls-files", "blame", "describe", "shortlog"}
)
READ_ONLY_MAKE_TARGETS: Final = frozenset(
    {
        "status",
        "blockers",
        "look-ahead",
        "docs-status",
        "docs-find",
        "skill-costs",
        "handoff-facts",
        "help",
        "doctor",
        "trace",
    }
)
MAKE_PROGRAM: Final = "make"
GIT_PROGRAM: Final = "git"
VARIABLE_ASSIGNMENT: Final = "="
DENY: Final = "deny"
ASK: Final = "ask"

# `.env` or `.env.<suffix>` as a path or a path's last part, not inside a longer name (`.envrc`,
# `process.env`). The example is the one such file an agent may read.
ENV_FILE_PATTERN: Final = re.compile(r"(?<![\w.$-])\.env(?:\.[\w-]+)*(?![\w-])")
ENV_EXAMPLE_NAME: Final = ".env.example"
# What ends one simple command and starts the next, as shlex splits them off.
COMMAND_SEPARATORS: Final = frozenset({";", "&&", "||", "|", "&", "(", ")", "\n"})
# git's own options before the subcommand that take a value as the next word.
GIT_OPTIONS_WITH_A_VALUE: Final = frozenset({"-C", "-c", "--git-dir", "--work-tree", "--namespace"})
FORCE_FLAGS: Final = ("--force", "--force-with-lease", "--mirror")
SHORT_FORCE_FLAG: Final = "f"
FORCED_REFSPEC_PREFIX: Final = "+"
ENV_REASON: Final = (
    "guard: this command names {name}, and an agent never reads a .env (a key it reads goes to the "
    "model provider and into the transcript); ask the owner for what you need from it"
)
FORCE_REASON: Final = (
    "guard: this is a force-push, and nobody force-pushes; a red pipeline gets an ordinary commit "
    "on top"
)
# The owner's "ask first" rules, each with the words that name its command.
REMOTE_VARIABLE: Final = "CLAUDE_CODE_REMOTE"
REMOTE_VALUE: Final = "true"
PROTECTED_BRANCHES: Final = frozenset({"main", "master"})
PUSH_SUBCOMMAND: Final = "push"
TAG_SUBCOMMAND: Final = "tag"
# A `git tag` with one of these lists or reads tags; any other with a name makes or deletes one.
TAG_READING_FLAGS: Final = frozenset(
    {
        "-l",
        "--list",
        "--contains",
        "--no-contains",
        "--points-at",
        "--merged",
        "--no-merged",
        "-n",
        "--sort",
        "--format",
        "--column",
        "--no-column",
        "-i",
        "--ignore-case",
        "-v",
        "--verify",
    }
)
APPROVAL_TARGETS: Final = frozenset({"docs-approve", "docs-reopen", "demo-approve", "demo-reopen"})
INSTALL_TARGETS: Final = frozenset({"tools", "kit-update"})
DOWNLOADING_TARGETS: Final = frozenset({"security-scan"})
DEPLOY_TARGET_PREFIX: Final = "deploy"
PAID_TARGETS: Final = frozenset({"demo-voice", "evals-record"})
PAID_CONFIRMATION: Final = "CONFIRM=1"
MODE_FLAG: Final = "--mode"
RECORD_MODE: Final = "record"
INSTALLERS: Final = frozenset({"brew", "apt", "apt-get", "pipx", "cargo", "go"})
INSTALL_SUBCOMMAND: Final = "install"
TOOL_INSTALLER: Final = "uv"
TOOL_SUBCOMMANDS: Final = ("tool", "install")
NODE_INSTALLER: Final = "npm"
NODE_INSTALL_SUBCOMMANDS: Final = frozenset({"install", "i", "add"})
NODE_GLOBAL_FLAGS: Final = frozenset({"-g", "--global"})
RELEASE_MAKER: Final = "gh"
# A command run as another user is read past that word and its options.
PRIVILEGE_PROGRAM: Final = "sudo"
RELEASE_SUBCOMMANDS: Final = ("release", "create")
ASK_PUSH_REASON: Final = (
    "guard: a push; the owner's rules say ask first before a git push, a tag or a deploy"
    " (in Claude Code's cloud, the session's own branch passes)"
)
ASK_TAG_REASON: Final = (
    "guard: a tag; the owner's rules say ask first before a git push, a tag or a deploy"
)
ASK_DEPLOY_REASON: Final = (
    "guard: a deploy; the owner's rules say ask first before a git push, a tag or a deploy"
)
ASK_APPROVAL_REASON: Final = "guard: `make {target}` is the owner's call; they run it, or say to"
ASK_PAID_REASON: Final = (
    "guard: a paid run; the owner's rules say ask first, with the dollar estimate, and run the free"
    " replay before it"
)
ASK_INSTALL_REASON: Final = (
    "guard: an install on the owner's machine; the owner's rules say ask first"
)
# A word that holds a space may be a command of its own, run by `bash -c` or `sh -c`.
NESTED_COMMAND_PATTERN: Final = re.compile(r"\s")
# When shlex cannot split the text (an unclosed quote), git push with any force sign refuses.
FORCE_FALLBACK_PATTERN: Final = re.compile(
    r"\bgit\b.*\bpush\b.*(?:--force|--mirror|\s-[a-zA-Z]*f|\s\+\S)"
)
# A heredoc whose delimiter is quoted, so the shell expands nothing in its body: `<<'EOF'`.
QUOTED_HEREDOC_PATTERN: Final = re.compile(r"<<(-?)[ \t]*(['\"])(\w+)\2")
# `git commit -m "$(cat <<'EOF'`, ending the line: the body of the heredoc is the commit's message.
COMMIT_MESSAGE_HEREDOC_PATTERN: Final = re.compile(
    r"^\s*git\s+commit\b[^|;&`]*\$\(\s*cat\s*<<-?[ \t]*(['\"])\w+\1\s*$"
)
# Any heredoc operator, quoted or not, other than a here-string's `<<<`.
HEREDOC_OPERATOR_PATTERN: Final = re.compile(r"(?<!<)<<(?!<)")
# Output sent on to another command, which may read what the text names: a pipe or a process
# substitution. Where the command has one, no text counts as only written.
SENT_ON_PATTERN: Final = re.compile(r"\||[<>]\(")
# What makes text run rather than sit: a command substitution.
EXPANSION_PATTERN: Final = re.compile(r"\$\(|`")
HEREDOC_WRITERS: Final = frozenset({"cat", "tee"})
ARGUMENT_WRITERS: Final = frozenset({"echo", "printf"})
COMMIT_SUBCOMMAND: Final = "commit"
COMMIT_MESSAGE_LONG_OPTION: Final = "--message"
COMMIT_MESSAGE_SHORT_OPTION: Final = "m"
HEREDOC_OPERATOR: Final = "<<"
REDIRECTION_CHARACTERS: Final = frozenset("<>")
REDIRECTION_OPERATOR_CHARACTERS: Final = frozenset("<>&|")
OUTPUT_REDIRECTION_CHARACTER: Final = ">"


def first_env_file_in(text: str) -> str:
    """Return the first `.env` file a text names, other than the example, or ""."""
    names = [match.group(0) for match in ENV_FILE_PATTERN.finditer(text)]
    return next((name for name in names if name != ENV_EXAMPLE_NAME), "")


def is_redirection(word: str) -> bool:
    """Say whether a word shlex split off is a redirection operator, such as `>`, `>>` or `<`."""
    characters = set(word)
    return (
        bool(characters & REDIRECTION_CHARACTERS) and characters <= REDIRECTION_OPERATOR_CHARACTERS
    )


def sends_output_to_a_file(words: list[str]) -> bool:
    """Say whether a simple command redirects its output, as `>` or `>>` does."""
    return any(is_redirection(word) and OUTPUT_REDIRECTION_CHARACTER in word for word in words)


def writes_its_heredoc_to_a_file(line: str) -> bool:
    """Say whether the line opening a heredoc only writes its body: to a file, or as a message."""
    if COMMIT_MESSAGE_HEREDOC_PATTERN.match(line):
        return True
    if EXPANSION_PATTERN.search(line):
        return False
    try:
        commands = simple_commands(line)
    except ValueError:
        return False
    heredoc_commands = [
        words for words in commands if any(word.startswith(HEREDOC_OPERATOR) for word in words)
    ]
    return bool(heredoc_commands) and all(
        Path(words[0]).name == "tee"
        or (Path(words[0]).name in HEREDOC_WRITERS and sends_output_to_a_file(words))
        for words in heredoc_commands
    )


def without_written_heredocs(command: str) -> str:
    """Return the command text without the bodies of the heredocs it only writes."""
    lines = command.split("\n")
    kept_lines: list[str] = []
    position = 0
    while position < len(lines):
        line = lines[position]
        kept_lines.append(line)
        position += 1
        every_heredoc_is_quoted = len(HEREDOC_OPERATOR_PATTERN.findall(line)) == len(
            QUOTED_HEREDOC_PATTERN.findall(line)
        )
        drop_bodies = every_heredoc_is_quoted and writes_its_heredoc_to_a_file(line)
        for heredoc in QUOTED_HEREDOC_PATTERN.finditer(line):
            strips_leading_tabs, delimiter = heredoc.group(1) == "-", heredoc.group(3)
            while position < len(lines):
                body_line = lines[position]
                position += 1
                ends_the_body = (
                    body_line.lstrip("\t") if strips_leading_tabs else body_line
                ) == delimiter
                if ends_the_body or not drop_bodies:
                    kept_lines.append(body_line)
                if ends_the_body:
                    break
    return "\n".join(kept_lines)


def words_that_may_be_read(words: list[str]) -> list[str]:
    """Return the words of a simple command that a program may read as a path or run as code.

    The arguments of `echo` or `printf` sent to a file, and a commit's message, are only written:
    they are left out unless they hold a command substitution.
    """
    program = Path(words[0]).name
    subcommand, arguments = git_subcommand_arguments(words)
    if program in ARGUMENT_WRITERS and sends_output_to_a_file(words):
        after_redirection = {
            position + 1 for position, word in enumerate(words) if is_redirection(word)
        }
        written_positions: set[int] = {
            position
            for position, word in enumerate(words)
            if position > 0 and not is_redirection(word) and position not in after_redirection
        }
    elif program == "git" and subcommand == COMMIT_SUBCOMMAND:
        first_argument = len(words) - len(arguments)
        written_positions = {
            first_argument + position + 1
            for position, argument in enumerate(arguments)
            if argument == COMMIT_MESSAGE_LONG_OPTION
            or (
                argument.startswith("-")
                and not argument.startswith("--")
                and argument.endswith(COMMIT_MESSAGE_SHORT_OPTION)
            )
        } | {
            first_argument + position
            for position, argument in enumerate(arguments)
            if argument.startswith(COMMIT_MESSAGE_LONG_OPTION + "=")
        }
    else:
        written_positions = set()
    return [
        word
        for position, word in enumerate(words)
        if position not in written_positions or EXPANSION_PATTERN.search(word)
    ]


def env_file_named(command: str) -> str:
    """Return the first `.env` file the command may read, other than the example, or ""."""
    if SENT_ON_PATTERN.search(command):
        return first_env_file_in(command)
    text = without_written_heredocs(command)
    try:
        commands = simple_commands(text)
    except ValueError:
        return first_env_file_in(text)
    words_read = [word for words in commands for word in words_that_may_be_read(words)]
    return first_env_file_in("\n".join(words_read))


def simple_commands(command: str) -> list[list[str]]:
    """Split shell text into simple commands, each a list of words; ValueError on bad quotes."""
    lexer = shlex.shlex(command, posix=True, punctuation_chars=True)
    lexer.whitespace_split = True
    words = list(lexer)
    commands: list[list[str]] = [[]]
    for word in words:
        if word in COMMAND_SEPARATORS:
            commands.append([])
        else:
            commands[-1].append(word)
    return [words_of_one for words_of_one in commands if words_of_one]


def git_subcommand_arguments(words: list[str]) -> tuple[str, list[str]]:
    """Return git's subcommand in a simple command and the words after it; ("", []) without git."""
    git_positions = [position for position, word in enumerate(words) if Path(word).name == "git"]
    if not git_positions:
        return "", []
    after_git = words[git_positions[0] + 1 :]
    skip_next_word = False
    for position, word in enumerate(after_git):
        if skip_next_word:
            skip_next_word = False
        elif word in GIT_OPTIONS_WITH_A_VALUE:
            skip_next_word = True
        elif not word.startswith("-"):
            return word, after_git[position + 1 :]
    return "", []


def is_force_argument(argument: str) -> bool:
    """Say whether one argument of `git push` makes it a force-push."""
    if argument.startswith(FORCE_FLAGS):
        return True
    if argument.startswith("-") and not argument.startswith("--"):
        return SHORT_FORCE_FLAG in argument[1:]
    return argument.startswith(FORCED_REFSPEC_PREFIX)


def is_force_push(command: str) -> bool:
    """Say whether any simple command in the text, or a command nested in one, is a force-push."""
    try:
        commands = simple_commands(command)
    except ValueError:
        return FORCE_FALLBACK_PATTERN.search(command) is not None
    for words in commands:
        subcommand, arguments = git_subcommand_arguments(words)
        if subcommand == "push" and any(is_force_argument(argument) for argument in arguments):
            return True
        nested = [word for word in words if NESTED_COMMAND_PATTERN.search(word)]
        if any(is_force_push(nested_command) for nested_command in nested):
            return True
    return False


def refusal_reason(command: str) -> str:
    """Return why the guard refuses a shell command, or "" when it lets the command run."""
    env_file = env_file_named(command)
    if env_file:
        return ENV_REASON.format(name=env_file)
    if is_force_push(command):
        return FORCE_REASON
    return ""


def in_the_cloud() -> bool:
    """Say whether this is a session in Claude Code's cloud, which pushes its own branch."""
    return os.environ.get(REMOTE_VARIABLE) == REMOTE_VALUE


def names_a_protected_branch(refspec: str) -> bool:
    """Say whether a refspec of `git push` names `main` or `master`, as source or destination."""
    sides = refspec.lstrip(FORCED_REFSPEC_PREFIX).split(":")
    return any(side.removeprefix("refs/heads/") in PROTECTED_BRANCHES for side in sides)


def push_asks(arguments: list[str]) -> bool:
    """Say whether a `git push` with these arguments is one the owner is asked about first."""
    refspecs = [argument for argument in arguments if not argument.startswith("-")][1:]
    return not in_the_cloud() or any(names_a_protected_branch(refspec) for refspec in refspecs)


def tag_asks(arguments: list[str]) -> bool:
    """Say whether a `git tag` makes or deletes a tag, rather than listing or reading them."""
    names = [argument for argument in arguments if not argument.startswith("-")]
    reads = any(argument.split("=")[0] in TAG_READING_FLAGS for argument in arguments)
    return bool(names) and not reads


def make_ask_reason(arguments: list[str]) -> str:
    """Return why a `make` command is asked about first, or "" when it is not."""
    targets = [
        argument for argument in arguments if not argument.startswith("-") and "=" not in argument
    ]
    approvals = [target for target in targets if target in APPROVAL_TARGETS]
    if approvals:
        return ASK_APPROVAL_REASON.format(target=approvals[0])
    if any(target in PAID_TARGETS for target in targets) and PAID_CONFIRMATION in arguments:
        return ASK_PAID_REASON
    downloads = any(target in DOWNLOADING_TARGETS for target in targets)
    if any(target in INSTALL_TARGETS for target in targets) or (
        downloads and PAID_CONFIRMATION in arguments
    ):
        return ASK_INSTALL_REASON
    if any(target.startswith(DEPLOY_TARGET_PREFIX) for target in targets):
        return ASK_DEPLOY_REASON
    return ""


def is_an_install(program: str, arguments: list[str]) -> bool:
    """Say whether a simple command installs something on the machine."""
    if program in INSTALLERS and INSTALL_SUBCOMMAND in arguments:
        return True
    if program == TOOL_INSTALLER and tuple(arguments[:2]) == TOOL_SUBCOMMANDS:
        return True
    return (
        program == NODE_INSTALLER
        and bool(arguments)
        and arguments[0] in NODE_INSTALL_SUBCOMMANDS
        and any(argument in NODE_GLOBAL_FLAGS for argument in arguments)
    )


def records_a_paid_run(words: list[str]) -> bool:
    """Say whether a simple command runs the eval suite against the paid model, `--mode record`."""
    return any(word == f"{MODE_FLAG}={RECORD_MODE}" for word in words) or any(
        first == MODE_FLAG and second == RECORD_MODE for first, second in itertools.pairwise(words)
    )


def without_privilege_prefix(words: list[str]) -> list[str]:
    """Return a simple command's words past a leading `sudo` and its options."""
    if not words or Path(words[0]).name != PRIVILEGE_PROGRAM:
        return words
    rest = words[1:]
    first_program = next(
        (position for position, word in enumerate(rest) if not word.startswith("-")), len(rest)
    )
    return rest[first_program:]


def ask_reason_of_one(given_words: list[str]) -> str:
    """Return why one simple command is asked about first, or "" when it is not."""
    words = without_privilege_prefix(given_words)
    if not words:
        return ""
    program = Path(words[0]).name
    subcommand, git_arguments = git_subcommand_arguments(words)
    makes_a_release = program == RELEASE_MAKER and tuple(words[1:3]) == RELEASE_SUBCOMMANDS
    reasons = (
        ASK_PUSH_REASON if subcommand == PUSH_SUBCOMMAND and push_asks(git_arguments) else "",
        ASK_TAG_REASON if subcommand == TAG_SUBCOMMAND and tag_asks(git_arguments) else "",
        make_ask_reason(words[1:]) if program == "make" else "",
        ASK_DEPLOY_REASON if makes_a_release else "",
        ASK_INSTALL_REASON if is_an_install(program, words[1:]) else "",
        ASK_PAID_REASON if records_a_paid_run(words) else "",
    )
    return next((reason for reason in reasons if reason), "")


def ask_reason(command: str) -> str:
    """Return why the guard asks the owner before a shell command, or "" when it does not."""
    try:
        commands = simple_commands(command)
    except ValueError:
        return ""
    for words in commands:
        reason = ask_reason_of_one(words)
        if reason:
            return reason
        nested = [word for word in words if NESTED_COMMAND_PATTERN.search(word)]
        nested_reasons = [ask_reason(nested_command) for nested_command in nested]
        if any(nested_reasons):
            return next(found for found in nested_reasons if found)
    return ""


def stand_by_marker(cwd: Path, session_id: str) -> Path | None:
    """Return the session's stand-by marker in git's folder, or None outside a repository."""
    name = STAND_BY_MARKER_PREFIX + MARKER_NAME_PATTERN.sub("_", session_id or "unknown")
    git_executable = shutil.which(GIT_PROGRAM)
    if git_executable is None:
        return None
    done = subprocess.run(  # noqa: S603  fixed arguments, no shell, the executable is resolved
        [git_executable, "-C", str(cwd), "rev-parse", "--git-path", name],
        capture_output=True,
        text=True,
        check=False,
    )
    if done.returncode != 0 or not done.stdout.strip():
        return None
    found = Path(done.stdout.strip())
    return found if found.is_absolute() else cwd / found


def is_standing_by(tool_call: object) -> bool:
    """Say whether the owner's stand by holds for this session: its marker is there."""
    if not isinstance(tool_call, dict):
        return False
    session_id = tool_call.get("session_id")
    cwd = tool_call.get("cwd")
    if not isinstance(session_id, str) or not isinstance(cwd, str):
        return False
    marker = stand_by_marker(Path(cwd), session_id)
    return marker is not None and marker.is_file()


def is_a_reader(words: list[str]) -> bool:
    """Say whether one simple command only reads: a listed reader, with nothing sent to a file."""
    if not words or sends_output_to_a_file(words):
        return False
    program, *arguments = without_privilege_prefix(words)
    if program == GIT_PROGRAM:
        subcommand, _ = git_subcommand_arguments(words)
        return subcommand in READ_ONLY_GIT_SUBCOMMANDS
    if program == MAKE_PROGRAM:
        targets = [
            word
            for word in arguments
            if VARIABLE_ASSIGNMENT not in word and not word.startswith("-")
        ]
        return bool(targets) and all(target in READ_ONLY_MAKE_TARGETS for target in targets)
    return program in READ_ONLY_PROGRAMS


def is_read_only(command: str) -> bool:
    """Say whether every simple command of the shell text only reads."""
    try:
        commands = simple_commands(command)
    except ValueError:
        return False
    return bool(commands) and all(is_a_reader(words) for words in commands)


def stand_by_reason(tool_call: object, command: str) -> str:
    """Why the guard asks while the owner's stand by holds; "" when it does not, or for a read."""
    if not isinstance(tool_call, dict) or not is_standing_by(tool_call):
        return ""
    tool_name = tool_call.get("tool_name")
    if tool_name == SHELL_TOOL:
        return "" if is_read_only(command) else STAND_BY_REASON.format(what="command")
    if tool_name in EDIT_TOOLS:
        return STAND_BY_REASON.format(what="edit")
    return ""


def shell_command_of(tool_call: object) -> str:
    """Return the command of a Bash tool call, or "" when the call is another tool's."""
    if not isinstance(tool_call, dict) or tool_call.get("tool_name") != SHELL_TOOL:
        return ""
    tool_input = tool_call.get("tool_input")
    command = tool_input.get("command") if isinstance(tool_input, dict) else None
    return command if isinstance(command, str) else ""


def write_decision(answer: str, reason: str) -> None:
    """Write the decision Claude Code reads from a PreToolUse hook's standard output."""
    decision = {
        "hookSpecificOutput": {
            "hookEventName": HOOK_EVENT,
            "permissionDecision": answer,
            "permissionDecisionReason": reason,
        }
    }
    sys.stdout.write(json.dumps(decision) + "\n")


def main() -> int:
    """Read the tool call from stdin, and refuse it when it breaks one of the rules."""
    try:
        tool_call: object = json.loads(sys.stdin.read())
        command = shell_command_of(tool_call)
        reason = refusal_reason(command)
        question = (
            (stand_by_reason(tool_call, command) or ask_reason(command)) if not reason else ""
        )
    # Any failure of the check asks: none may let a command pass unasked.
    except Exception as error:
        failure = f"{type(error).__name__}: {error}"
        write_decision(ASK, f"guard: its check failed ({failure}); say yes to run it")
        return 0
    if reason:
        write_decision(DENY, reason)
    elif question:
        write_decision(ASK, question)
    return 0


if __name__ == "__main__":
    sys.exit(main())
