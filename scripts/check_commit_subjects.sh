#!/bin/sh
# Every commit a pull request adds has a Conventional Commit first line (.githooks/commit-msg).
#
#     scripts/check_commit_subjects.sh <base>      the commits in <base>..HEAD
#
# The commit-msg hook holds a commit made on a machine with the hooks on; `--no-verify`, a commit
# made before the hooks were on, and an edit made on the forge's web page pass it. CI runs this
# script on each pull or merge request, over the subjects since the base, through the same hook, so
# the two cannot disagree: a merge, a revert, a fixup or a squash passes here as it passes there.
# Exit 0 when every subject passes, 1 naming each that does not, 2 when the base cannot be read.
set -u

base="${1:-}"
if [ -z "$base" ]; then
  echo "check_commit_subjects: give the base to compare with, such as origin/main" >&2
  exit 2
fi
root=$(git rev-parse --show-toplevel 2>/dev/null) || { echo "check_commit_subjects: not a git repository" >&2; exit 2; }
hook="$root/.githooks/commit-msg"
if [ ! -x "$hook" ]; then
  echo "check_commit_subjects: $hook is not there, or not executable" >&2
  exit 2
fi
if ! git rev-parse --verify --quiet "$base^{commit}" >/dev/null; then
  echo "check_commit_subjects: the base $base is not a commit this clone has; fetch it first" >&2
  exit 2
fi

subjects=$(git log --format=%s "$base..HEAD")
count=0
refused=0
message_file=$(mktemp)
trap 'rm -f "$message_file"' EXIT
printf '%s\n' "$subjects" | while IFS= read -r subject; do
  [ -n "$subject" ] || continue
  printf '%s\n' "$subject" >"$message_file"
  if ! "$hook" "$message_file" >/dev/null 2>&1; then
    echo "check_commit_subjects: not a Conventional Commit: $subject"
  fi
done | tee "$message_file.refused"
refused=$(grep -c . "$message_file.refused" || true)
count=$(printf '%s\n' "$subjects" | grep -c . || true)
rm -f "$message_file.refused"
if [ "$refused" -gt 0 ]; then
  echo "check_commit_subjects: $refused of $count subject(s) since $base refused; write <type>(<scope>): <subject>"
  exit 1
fi
echo "check_commit_subjects: $count subject(s) since $base, each a Conventional Commit"
exit 0
