# Link Cleaner

A Chrome extension that removes tracking from links automatically

Instructions for any coding agent; Claude Code and Cursor read this file directly.

## Read first

1. `HANDOFF.md`: where things stand, what is settled, what is open for the owner.
2. `docs/index.md`: what the project knows, a level at a time. Open only what the task needs.

## Commands

| Command | What it does |
|---|---|
| `make tools` | The gate's tools at CI's versions. |
| `make bootstrap` | Once per clone: the gate's needs, the hooks. |
| `make gate` | Everything a push must pass; `make gate-lint`, one group. |
| `make checks` | The project's own checks (`scripts/checks.conf`); `make check C=<name>` runs one. |
| `make docs-index`, `make docs-touch`, `make docs-log` | The index files, after a change under `docs/`; a concept's `generated` stamp; a log entry. |
| `make look-ahead` | Before a pull request: what else may have to change. |
| `make blockers` | What blocks the work; where the plan needs the owner. |
| `make status`, `make handoff-facts` | Where the work stands; what the handoff states. |
| `make skill-costs S=…`, `make ledger` | A skill's past cost; its ledger. |
| `make pins`, `make links`, `make kit-drift`, `make doctor` | A moved pin; a dead address; a newer kit; machine readiness. |
| `make review` | The review dashboard; `apply-review` applies what you save. |
| `make help` | The full list. |

Run `scripts/gate.sh`, not an approximation. Hooks
(`.claude/settings.json`) ready a cloud session, refuse a `.env` read or a force-push, hold
writes after "stand by", give a language's rules before its first edit, and run the lint group
before a turn that changed files ends: fix what it names.

## Working rules

1. **Ask the owner before:** a paid model run (say the dollar estimate; a free replay first) ·
   anything on production · any `git push`, tag or deploy · any install on their machine.
2. **Commit locally at every checkpoint**, on a `feat/…` branch, with Conventional Commits. Never
   force-push; a red pipeline gets a commit on top.
3. **Test first.** Write the test or the eval case, watch it fail, then the code.
4. **Never weaken a check to make it pass.** A test, an eval expectation, a threshold or a baseline
   changes only with the reason stated in the same change.
5. **Tracer bullet, then vertical slices** (`docs/METHOD.md`). **Every decision is defensible**
   (`defend-decision`).
6. **No secrets or sensitive data** in code, logs, traces, eval output, commits.
7. **Describe the current state:** no sprint or week names in code or configuration; history
   belongs in `docs/log.md`.
8. **Verify before claiming.** Read the source or run the command. Another AI's notes are input.
9. **The repository's documents are the source of truth, not memory:** a durable fact goes in its
   document in the same change.

## Knowledge

`docs/` is an Open Knowledge Format bundle the gate checks: write every document there with
`write-okf-concept`, never beside code. `make docs-reopen` is the owner's call;
`make docs-approve` runs only through their review (`REVIEW=`) or on their word.

## Code conventions

For every language in this repository:

1. **Names say what the thing is.** Long and descriptive, with the unit, and no abbreviation a
   newcomer must look up. The few exceptions are in the language's own rules.
2. **Assign once.** A new name for each intermediate value, so every stage shows in a debugger
   and a stack trace; never rebind a parameter or reuse a name. The few exceptions are in the
   language's own rules.
3. **Type everything**, with the language's strictest checking; an escape hatch gives its reason.
4. **Document as you go.** A doc comment on every module, class and function, changed with the
   behavior.

Read a language's rules, which say how these are checked, before you write or change a file in it:
- The TypeScript project lives in `.`: `docs/rules/typescript-conventions.md`.

## Skills

Each gate in `docs/METHOD.md` has a skill (`.claude/skills/`): `kickoff` (`docs/PLAN.md`),
`audit-codebase` (`docs/AUDIT.md`), `define-personas` (`docs/USERS.md`), `plan-architecture`
(`docs/ARCHITECTURE.md`), `define-key-metrics` (`docs/KEY_METRICS.md`), `write-evals` (`evals/`).
Start one on your own only as its text allows; the hook asks before a second gate
run or one over the cap. `kickoff`, `quick-kickoff`, `audit-security` and `set-up-deploy` run only
on the owner's call, by name. The others: `align`, `defend-decision`, `handoff`,
`estimate-tokens`, `blockers`, `status-update`, `apply-review`, `write-okf-concept`, and `look-ahead`, which closes
each pull request after the `reviewer` sub-agent reads it.

