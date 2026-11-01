---
name: quick-kickoff
description: Switches the project into quick mode and runs the kickoff under it, so the same three documents as kickoff are written, the gate ladder gets a clock in docs/METHOD.md, each gate is written in one pass to its minimum, one review comes after the eval case, then the tracer bullet. Use when the owner has about an hour to show a working feature (an interview, a time crunch) and starts it by name with the brief; never on the model's own initiative.
disable-model-invocation: true
metadata:
  version: "1.2.2"
---

# Kick off in quick mode

The owner has about an hour. The whole ladder in `docs/METHOD.md` still runs; what changes is the
size of each draft, that no go is asked between the gates, and that the owner's notes come in one
sitting. Write no product code.

The brief is what was given with this command; if nothing was, ask for it, as `kickoff` does.

## 1. Switch the mode on

`scripts/status.py --start-clock` writes the clock on the first line under the "Quick mode"
heading of `docs/METHOD.md`, the build green 35 minutes from now unless the brief says otherwise
(`--minutes <n>`); with `one-shot` as the brief's first word, `--one-shot` puts the word in the
line. Commit the clock on its own.

## 2. Run the kickoff under it

Read `.claude/skills/kickoff/SKILL.md` and follow its steps, not repeated here, under the
`quick-kickoff` row of the method's table:

- At most two questions, each with a recommendation, in one message; none the brief answers.
- `docs/PLAN.md` (`type: Plan`): phase 1 is the tracer bullet, at most two slices follow, effort is
  in minutes, and the cut order comes first.
- `docs/DELIVERABLES.md` (`type: Deliverables`), as the kickoff says.
- The `write-okf-concept` skill's rules hold: the frontmatter, `make docs-index`, `docs/log.md`.

## 3. Start the next gate at once

Commit the three documents, then start `audit-codebase` yourself: in quick mode no go is asked
between the gates. The one stop for the owner's notes is after `write-evals`, before the tracer
bullet: run `make review` and say its address. "Ask first" stays: a push, a paid run (a
recording), an install.

## One shot

With `one-shot` as the first word given with the command,
the owner's review comes after the build. The clock line reads
`Quick mode on since <date and time>; one-shot; the build green by <time>.` Ask no question: each
takes its recommendation, and the plan's decisions table says so ("taken in one shot"). Skip the
stop after `write-evals`; at the end run `make review`, say its address and return every
gate's digest. "Ask first" stays: a
line `Paid: up to <amount>` in the brief is the yes for recordings under that amount, else a
hand-written recording named as a stand-in; a push never.

## Acceptance

- [ ] The clock stands on the first line under "Quick mode" in `docs/METHOD.md`, committed
- [ ] The kickoff's own acceptance holds, `make docs-index` was run and `docs/log.md` has the entry
- [ ] At most two questions, or none in one shot, and at most two slices after the tracer bullet
- [ ] `audit-codebase` was started without asking
