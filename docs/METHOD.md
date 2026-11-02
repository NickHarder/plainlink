---
type: Method
title: "Method: gated, skill-driven delivery"
description: The gates this project moves through, the skill behind each one, and the build order.
status: stable
generated: { by: claude-code/2.1.316, at: 2026-11-01T19:39:42Z }
verified:
  - { by: human:nickharder, at: 2026-11-01T20:50:10Z }
approved_sha256: f4a973c5aebf41167260d717c4f366a750f557b7de786a2588087a6b77055de5
---

# Method: gated, skill-driven delivery

Work proceeds as a ladder of gates. Each gate is driven by one skill and produces its artifact (the
first gate produces three). The next gate does not start until that is committed. The skills are in `.claude/skills/`, or in the
owner's `~/.claude/skills/` when the project does not carry its own copy; Claude Code and Cursor read
both places.

| Gate | Skill | Artifact |
|---|---|---|
| 0 | `kickoff` | `docs/PLAN.md`, this ladder adjusted to the project, `docs/DELIVERABLES.md` |
| 1 | `audit-codebase` | `docs/AUDIT.md` (**hard gate**: no product code before it). Link Cleaner has no existing system, so the audit covers what it builds on: the Chrome and Firefox extension platforms (Manifest V3, `declarativeNetRequest` and its limits, permissions) and both stores' review policies |
| 2 | `define-personas` | `docs/USERS.md`, which reads [URL Cleaner's reviews](research/url-cleaner-reviews.md) as evidence, at the owner's request |
| 3 | `plan-architecture` | `docs/ARCHITECTURE.md` |
| 4 | `define-key-metrics` | `docs/KEY_METRICS.md` |
| 5 | Test first, then the build | The tracer bullet: one feature, end to end, with its test and its corpus case, gate green |
| 6 and on | Test first, then the build | Vertical slices, one at a time |

**Adjusted at kickoff (2026-11-01):** gates 5 and on name no `write-evals` run. The kit's eval
harness is Python-only and this project has no Python layer and no model calls; the cleaning corpus
(tracked → clean, and must-not-touch) lives as vitest table tests under `tests/corpus/`, and plays
the eval suite's part: every slice adds its cases there first, and they block every push. Where this
ladder says "eval case" below, read "corpus case".

A gate skill runs on its own when this ladder names it as the next gate and the previous artifact is
committed, its inputs exist, its estimate (`make skill-costs`) is not over the project's cap and its
result is a draft; a first run has no estimate and goes. It asks first, with the number, over the
cap, and for a second run of a gate whose artifact exists: that run is the owner's to start.
`kickoff` runs only when the owner calls it: it needs the owner's brief.

Cross-cutting: `defend-decision` writes the claim / evidence / alternative / why rejected / how to
reverse block used in every document. `handoff` keeps `HANDOFF.md` current. `look-ahead` closes a
change in one pull request: what else has to change with the code, done in the same branch.
`estimate-tokens` says what a skill will cost before it runs, from what it cost before.
`blockers` says what holds the work up now and where the plan will need the owner.
`status-update` says where the work stands, the share done and a rough ETA, from `make status`.
`align` asks, once and before a plan or a feature, only what changes the work, then goes on.
`audit-security` runs the slow security scan, only when the owner asks.
`write-okf-concept` keeps every document under `docs/` a concept of one knowledge bundle, which the
gate checks. `apply-review` carries a review the owner saved from the dashboard (`make review`)
into the documents it judges, and answers each verdict.

## Build order: tracer bullet, then vertical slices

- The first build gate after the architecture is a **tracer bullet**: one real feature, thin, through
  every layer the architecture names (input, logic, model call, storage, output, one test, one eval
  case, the gate, CI, and the deploy path if there is one, which the owner sets up with the
  `set-up-deploy` skill). It is done when the gate is green on it end to end.
- No second feature and no horizontal work (a complete data layer, a full API surface, a shared
  abstraction) starts before the tracer bullet is committed and green.
- After it, work proceeds one **vertical slice** at a time. A slice is one user-visible capability with
  its own test and eval case, and it leaves the gate green.
- A layer is widened only when a slice needs it.
- Anything the tracer bullet shows to be wrong in the architecture goes into the `docs/ARCHITECTURE.md`
  deviation register before the next slice starts.

## Rules the skills enforce

1. A finding without a reproduction is not a finding.
2. Every capability traces to a `docs/USERS.md` use case, a `docs/AUDIT.md` finding and an eval
   category.
3. A departure from the brief or the plan goes in the `docs/ARCHITECTURE.md` deviation register, with
   evidence and a substitute.
4. No product code exists before `docs/AUDIT.md` is written.
5. No horizontal work exists before the tracer bullet is green.
6. A test or an eval case is written, and seen to fail, before the code that makes it pass.
7. Every eval case names the use case or finding it guards and the key metric it feeds, by id.
   `make trace` prints the chain from the north star down, and the gate fails on an id that is
   defined nowhere.

## Quick mode

For a phase that must show a working feature within the hour: an interview, a time crunch. The
owner switches it on by typing `/quick-kickoff` with the brief; nothing switches it on by itself.
The ladder, its order and every artifact stay. What changes: each gate is written in one pass, to
the minimum its row below states; no go is asked between the gates; the owner reads each gate's
digest as it lands and gives their notes in one sitting after the eval case; then the tracer
bullet is built. `quick-kickoff` writes the clock on the first line under this heading, with
`scripts/status.py --start-clock`, as `Quick mode on since <date and time>; the build green by
<time>.` With `one-shot` as the first word given to `quick-kickoff`, the clock line carries
`one-shot` too (`--one-shot`), no question is asked, each
takes its recommendation, and the owner's notes come after the build. A gate skill that finds a
clock here holds its draft to its row and says in its summary what was left thin. A draft not done at
its clock is written as it is and committed. The owner is the clock: nothing mechanical holds a
gate to minutes, and the turn cap of the `gate` agent is the only stop; the Stop hook says the
minutes left at every turn's end, so that the clock is read and not kept in anyone's head. A push, a paid run (a
recording) and an install still ask first.

| Gate | In quick mode |
|---|---|
| `quick-kickoff` | At most two questions. The tracer bullet and at most two slices after it, effort in minutes, the cut order first. Then the next gate starts at once. |
| `audit-codebase` | No area sub-agents: the gate agent reads the brief's systems itself. At most one finding for each area that applies, each with its reproduction; one line for each area left out, and why. |
| `define-personas` | The primary persona, one secondary for the authorization boundary, one anti-persona, two moments, two use cases; every field, one line each. |
| `plan-architecture` | The summary at the length the skill says. Trust boundaries as a list, one request traced, the tracer bullet; the matrix holds the tracer bullet's rows; the deviation register starts empty. |
| `define-key-metrics` | One north star, three drivers, two guardrails, each concept under 80 words; the eval pass rate as the measurement of each. |
| `write-evals` | One core case for the tracer bullet, guarding its use case and feeding the north star. A recording when the provider is wired, with the owner's yes; a hand-written one otherwise, named as a stand-in. |
