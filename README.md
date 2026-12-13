# Plainlink

A Chrome extension that strips tracking tags from the links you open, copy and share. Nothing
leaves your device: no account, no analytics, no remote rules.

```text
Before  https://news.example/story?utm_source=newsletter&fbclid=IwAR0x
After   https://news.example/story
```

It works on its own: the well-known tags are removed before the page loads, tracking redirects
from Google, Facebook and others are skipped, and "Copy clean link" is on the right-click menu
and Alt+Shift+C. If a site breaks, turn Plainlink off for that site from its toolbar icon. The
[privacy policy](docs/store/privacy-policy.md) says what it handles and why.

## Working on it

Start here:

- **You own the project:** [`HANDOFF.md`](HANDOFF.md), "Open, for the owner" first, then
  `make review` for what the gates drafted, then [`docs/log.md`](docs/log.md) for what changed and why.
- **You work on it, human or agent:** [`AGENTS.md`](AGENTS.md), then [`HANDOFF.md`](HANDOFF.md),
  then [`docs/METHOD.md`](docs/METHOD.md).
- **You are new to it:** `docs/index.md`, which `make bootstrap` writes, then
  [`docs/METHOD.md`](docs/METHOD.md), then [`docs/log.md`](docs/log.md).

## Quick start

```bash
make bootstrap    # once per clone: what the gate needs, and the git hooks
make gate         # everything a push must pass; $0, offline
make pins         # has an action, a tool or a vendored library moved past its pin? Needs the network
```

## Build and try the extension

```bash
npm ci                 # the dev dependencies, at the lock file's versions
npm run build          # dist/, the Chrome extension
npm run test:e2e       # the browser specs in Playwright's Chromium, offline
npm run package        # artifacts/: the Chrome Web Store zip
```

Load `dist/` at `chrome://extensions` (Developer mode, "Load unpacked"). The first release is
Chrome only; Firefox, Firefox for Android and Edge support waits on the branch
`browsers/firefox-edge`.

## What's here

Skills, which Claude Code and Cursor both run from `.claude/skills/`:

| Skill | What it does | Who starts it | Writes |
|---|---|---|---|
| `kickoff` | Turns your brief into the plan, the gate ladder and the deliverables | You, by name | `docs/PLAN.md`, `docs/DELIVERABLES.md` |
| `quick-kickoff` | Quick mode: the same ladder in about an hour, each gate in one pass at its minimum, one review, then the tracer bullet | You, by name | the clock in `docs/METHOD.md`, then what `kickoff` writes |
| `audit-codebase` | Audits what the project builds on, one sub-agent per area, skipping the kit's unchanged files | An agent, within the cap | `docs/AUDIT.md` |
| `define-personas` | The users, the moments in their day, the use cases | An agent, within the cap | `docs/USERS.md` |
| `plan-architecture` | Trust boundaries, one request traced, the tracer bullet | An agent, within the cap | `docs/ARCHITECTURE.md` |
| `define-key-metrics` | One north star, its drivers and guardrails, each with a real source | An agent, within the cap | `docs/KEY_METRICS.md`, `docs/metrics/` |
| `write-evals` | Eval cases planned from the north star down, each naming what it guards | An agent, within the cap | cases under `evals/` |
| `align` | Before a plan or a feature: what the repository settles, then only the questions that change the work, then the work | You, or an agent, when it fits | nothing: questions, then the work |
| `handoff` | Says where things stand, so the next session starts from the repository | An agent, when it fits | `HANDOFF.md` |
| `look-ahead` | Closes a change in one pull request: what else has to change with it | An agent, when it fits | the documents, tests, handoff and log of the branch |
| `blockers` | What blocks the work now, and where the plan will need you | An agent, when it fits | nothing: a report |
| `estimate-tokens` | What a skill will cost, from what it cost before, in tokens and minutes | An agent, when it fits | nothing: a number |
| `status-update` | A short update: done, now, next, the share done with its denominator, a rough ETA in hours, from `make status` | An agent, when it fits | nothing: a report |
| `defend-decision` | Claim, evidence, alternative, why rejected, how to reverse | An agent, when it fits | a decision block in the document at hand |
| `write-okf-concept` | Keeps every document a concept of the bundle | An agent, when it fits | any document under `docs/` |
| `apply-review` | Carries the review you saved from the dashboard (`make review`) into the documents, and answers each verdict | An agent, when it fits | the documents, the review's answers, the log |
| `audit-security` | The slow security scan: secrets, static analysis, dependencies | You, by name | `docs/audit/security-review.md` |
| `set-up-deploy` | The deploy path through CI: dev on every merge, production after your approval | You, by name | the deploy workflow, a decision record, the handoff |

"Within the cap": a first run goes and sets the estimate; a second run, or one estimated over
`SKILL_RUN_CAP_TOKENS` in `scripts/kit.conf`, asks you first.

The commands you will use most: `make bootstrap` once per clone, `make gate` before a push,
`make blockers` for what waits on you, `make docs-status` for where each document stands, and
`make docs-approve DOC=<file>` to approve one (yours alone). `make help` lists every command.
Your code's own lint and tests, in any language, go in `scripts/checks.conf`, one a line; the gate and
CI run them, and `make checks` lists them.

## Where to look

- [`HANDOFF.md`](HANDOFF.md): where things stand.
- [`AGENTS.md`](AGENTS.md): the working rules and conventions, for people and for coding agents.
- [`docs/index.md`](docs/index.md): what the project knows, a level at a time.
  [`docs/METHOD.md`](docs/METHOD.md) is the gates this project moves through, and the build order.
