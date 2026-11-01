#!/bin/sh
# The check before a turn ends. The Stop hook in .claude/settings.json runs this script each time
# Claude Code is about to hand the turn back:
#
#     scripts/stop_check.sh [<check command>...]     (default: scripts/gate.sh --only lint)
#
# When the turn left tracked files changed or new files beside them (`git status --porcelain`), it
# runs the check. Red (exit 1) keeps the turn going: exit 2, with the check's last lines on stderr,
# which Claude Code hands the model as the reason to go on. It does so up to MAX_BLOCKS times in a
# row; a stop that follows one of its blocks says so (`stop_hook_active` in the JSON on stdin), and
# the count, kept in a file of the session's own in git's folder, starts again at any other stop. After the last
# try the turn ends, and the owner is told the check is still red. A clean tree and a green check
# end the turn. A check that cannot run at all (any other exit: a tool missing, the project not
# bootstrapped) never blocks: it is said to the owner as a system message, and the turn ends.
# In quick mode, the clock's minutes left (scripts/status.py --clock) go with every stop: to the
# owner as a system message when the turn ends, in the reason when it goes on. And once every
# STATUS_NUDGE_MINUTES (30; 0 turns it off) a turn that would end is kept going once more, with the
# lines of scripts/status.py, so that the owner gets a short status update; the time of the last
# nudge is kept in git's folder, as the count is.
#
# POSIX sh.
set -u

REPORT_LINES=40
MAX_BLOCKS=3
STATUS_NUDGE_MINUTES=${STATUS_NUDGE_MINUTES:-30}
STATUS_LINES=15

# Prints a system message for the owner as Claude Code reads it: JSON, with control characters
# dropped, tabs as spaces, and quotes and backslashes escaped.
tell_the_owner() {
  message=$(printf '%s' "$1" |
    tr -d '\000-\010\013-\037' | tr '\t' ' ' |
    sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' | awk '{ printf "%s\\n", $0 }')
  printf '{"systemMessage": "%s"}\n' "$message"
}

# The status script: a project's under scripts/, the kit's under template/scripts/; or nothing.
status_script() {
  if [ -f scripts/status.py ]; then echo scripts/status.py
  elif [ -f template/scripts/status.py ]; then echo template/scripts/status.py
  fi
}

# The quick-mode clock's line, or nothing: a project has scripts/status.py, the kit has not.
clock_line() {
  [ -f scripts/status.py ] || return 0
  scripts/status.py --clock 2>/dev/null | head -n 1
}

# Once every STATUS_NUDGE_MINUTES, keeps a turn that would end going once more, with the status
# lines as the reason: the owner asked for a short update about every half hour. The first stop of
# a session only notes the time. Nothing happens without a status script, or with the minutes at 0.
nudge_for_a_status_update() {
  script=$(status_script)
  [ -n "$script" ] && [ "$STATUS_NUDGE_MINUTES" -gt 0 ] 2>/dev/null || return 0
  now=$(date +%s)
  if [ ! -f "$nudge_file" ]; then
    printf '%s\n' "$now" >"$nudge_file"
    return 0
  fi
  last=$(cat "$nudge_file")
  case $last in '' | *[!0-9]*) last=$now ;; esac
  quiet_minutes=$(( (now - last) / 60 ))
  [ "$quiet_minutes" -ge "$STATUS_NUDGE_MINUTES" ] || return 0
  printf '%s\n' "$now" >"$nudge_file"
  status_lines=$("$script" 2>/dev/null | head -n "$STATUS_LINES")
  printf 'status update: %s minutes since the last one; give the owner a short update (the status-update skill: done, in progress, next, the share done, a rough ETA), then hand back. From make status:\n%s\n' \
    "$quiet_minutes" "$status_lines" >&2
  exit 2
}

# Ends the turn, telling the owner the clock when there is one, unless a status update is due.
end_the_turn() {
  nudge_for_a_status_update
  clock=$(clock_line)
  [ -z "$clock" ] || tell_the_owner "$clock"
  exit 0
}

stop=$(cat)
session=$(printf '%s' "$stop" | sed -n 's/.*"session_id"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1)
root=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
cd "$root" || exit 0
# The session's id, as a file name: only letters, digits, - and _.
session_name=$(printf '%s' "${session:-unknown}" | tr -c 'A-Za-z0-9_-' '_')
count_file=$(git rev-parse --git-path "stop-check-blocks-$session_name")
nudge_file=$(git rev-parse --git-path "status-update-at-$session_name")

blocks_so_far=0
if printf '%s' "$stop" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true' &&
  [ -f "$count_file" ]; then
  blocks_so_far=$(cat "$count_file")
fi
case $blocks_so_far in '' | *[!0-9]*) blocks_so_far=0 ;; esac

if [ -z "$(git status --porcelain)" ]; then
  rm -f "$count_file"
  end_the_turn
fi

[ $# -gt 0 ] || set -- scripts/gate.sh --only lint
report=$("$@" 2>&1)
code=$?
last_lines=$(printf '%s\n' "$report" | tail -n "$REPORT_LINES")

case $code in
  0)
    rm -f "$count_file"
    end_the_turn
    ;;
  1)
    try_number=$((blocks_so_far + 1))
    if [ "$try_number" -gt "$MAX_BLOCKS" ]; then
      rm -f "$count_file"
      clock=$(clock_line)
      tell_the_owner "$(printf 'stop check: "%s" is still red after %s tries; the turn ends with it red:\n%s\n%s' \
        "$*" "$MAX_BLOCKS" "$last_lines" "$clock")"
      exit 0
    fi
    printf '%s\n' "$try_number" >"$count_file"
    printf 'stop check: "%s" is red after the changes of this turn (try %s of %s); fix what it names, then hand back:\n%s\n' \
      "$*" "$try_number" "$MAX_BLOCKS" "$last_lines" >&2
    clock=$(clock_line)
    [ -z "$clock" ] || printf '%s\n' "$clock" >&2
    exit 2
    ;;
  *)
    tell_the_owner "$(printf 'stop check: "%s" could not run (exit %s):\n%s' "$*" "$code" "$last_lines")"
    exit 0
    ;;
esac
