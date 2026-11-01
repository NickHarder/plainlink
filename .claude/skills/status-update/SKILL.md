---
name: status-update
description: Gives a short status update, what is done, what is in progress, what comes next, the share done with its denominator and a rough ETA in hours, from `make status` (the branch and the time since its first commit, the gate documents committed, the deliverables by status, the plan's phases with their hours, the quick-mode clock) and the one thing only the session knows, which phase is in progress. Use when the owner asks where things are, how far along the work is or how long is left, after a checkpoint commit, or about every half hour in a long session. It reports only and has no clock of its own; on a clock the owner runs it with `/loop 30m /status-update`, and the Stop hook asks for one once every thirty quiet minutes.
metadata:
  version: "1.0.3"
---

# A status update

Short, in numbers where there are numbers, and honest about what is a guess. `make status` gives
the numbers the repository can be asked for; this skill adds the one thing only the session knows,
which phase is in progress, and writes the update in at most eight lines.

## Steps

1. Decide which phase of the plan is in progress, from this session's work and the commits on the
   branch. The plan is `docs/PLAN.md`, or the plan in this conversation; a plan under `docs/plans/`
   is named with `PLAN=<file>`.
2. `make status PHASE=<n>` (with `PLAN=<file>` for a plan under `docs/plans/`; the kit's own
   Makefile has the same target). It reads git and the documents, runs nothing else, and takes a
   second.
3. Write the update from its lines, each of these on a line of its own, and leave out one that has
   nothing to say:

   ```
   Status at <time, with its zone>, on <branch>: <commits> commits, <time> since the first.
   Done: <the phases done, or what this session finished>.
   Now: phase <n>, <its title>: <what is being done>.
   Next: <the next phase, or the gate the ladder names next>.
   Progress: <done> of <total> phases (<share>%); <met> of <rows> deliverables met; gates <committed> of <total>, the ones ahead at the ledger's minutes.
   ETA: about <hours> h of work left, rough: <the plan's hours> at <pace>x the plan.
   Needs you: <the next **You act:** line of the plan, or nothing until <the point>>.
   ```

4. Say in a word where a number comes from when it is not plain: the plan's hours, the
   deliverables table, the clock.

## Rules

- A share carries its denominator, always: "2 of 5 phases (40%)", never "40% done". A number the
  script did not print is not written.
- An ETA is hours of work, rounded to the half hour, and is called rough; it is never a time of
  day, and never a promise. With no phase done yet it is the plan's own hours, and says so. A pace
  over 1.5x the plan is said in the update: the plan's hours are stale, and the owner may want
  to cut.
- The pace is time worked, not the calendar: the commits since the plan was committed, a gap of
  over two hours between two commits left out as a break. A full build that spans days and
  branches still gets hours of work, and so does an hour in quick mode.
- In quick mode, the clock's minutes left come first.
- Report only: no gate run, no document changed, no commit and no push for an update.
- One update about every half hour in a long session, and none when nothing changed since the
  last one: then "no change since <time>" in one line. Nothing fires this skill by itself: the
  model picks it up from its description, the owner types `/status-update`, or Claude Code's
  `/loop 30m /status-update` runs it on a clock, quiet session or not.
- Never read `.env` for anything here.
