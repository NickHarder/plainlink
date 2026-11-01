# Handoff: Link Cleaner

If you are picking this work up, human or model: read this file top to bottom first. The `handoff` skill
refreshes it; it describes the current state.

Last updated: 2026-11-01, after kickoff.

## Where things stand

| Area | State | Proof |
|---|---|---|
| Scaffold | Created from the kit | `.copier-answers.yml` |
| Gate | Green | `make gate` |
| Kickoff | `docs/PLAN.md`, `docs/METHOD.md`, `docs/DELIVERABLES.md` drafted; not approved | `make docs-status` |

## Open, for the owner

- Review and approve `docs/PLAN.md`, `docs/METHOD.md` and `docs/DELIVERABLES.md` (`make review`).
- Then the next gate: `audit-codebase` (the extension platforms and store policies; no product code before it).

## How to check your work

```bash
make bootstrap    # once per clone
make gate         # everything a push must pass
```

## Rules

In `AGENTS.md`, this project's own included: every session reads that file.

## Where everything is

- `AGENTS.md`: instructions for coding agents (commands, working rules).
- `docs/index.md`: what the project knows, a level at a time; `docs/METHOD.md` is the gates and the
  build order.
- `docs/log.md`: what changed and why, newest first.
- `.claude/skills/`: the skill behind each gate.
- `scripts/gate.sh`: the one definition of what a push must pass.

## Do not commit

In `AGENTS.md`.

## Settled; do not reopen without the owner

The decisions of 2026-11-01 in `docs/PLAN.md`: own rule list, publish to both stores, Chrome and
Firefox, esbuild, and doing what URL Cleaner does not (`docs/research/url-cleaner-reviews.md`).

## Known limitations

Nothing yet.

## History

In `docs/log.md`, newest first.
