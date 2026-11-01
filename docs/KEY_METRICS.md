---
type: Key Metrics
title: "Key metrics: what proves Link Cleaner keeps its promise, measured without watching anyone"
description: The north star, four drivers and three guardrails that prove the promise to the owner in USERS.md, each a pass rate or a count from the vitest corpus and the Playwright browser tests, since the extension collects no usage data by design.
tags: [metrics, gate]
status: stable
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-01T20:52:10Z }
sources:
  - id: brief
    resource: ../BRIEF.md
  - id: method
    resource: METHOD.md
  - id: plan
    resource: PLAN.md
  - id: users
    resource: USERS.md
  - id: architecture
    resource: ARCHITECTURE.md
  - id: audit
    resource: AUDIT.md
  - id: owner-run
    resource: "The owner's instructions for this gate run, 2026-11-01, as the launching agent passed them: the measurements are the vitest corpus pass rates and the Playwright browser tests; no metric may depend on usage data collected from users; settle open choices with a defensible default and stop only on a true blocker"
verified:
  - { by: human:nickharder, at: 2026-11-01T21:10:15Z }
approved_sha256: e2ca72f888d74acefa66cce48ec4d87fdc1d10cffe6b64735793225baef0fedb
---

# Key metrics: Link Cleaner

**How to read this draft.** The promise to P-01 is that every link they open lands clean in the
address bar without their doing anything, and that they can see what was taken off[^users]. Each
metric below proves a part of that promise. Every card is a concept under [metrics/](metrics/index.md).

**No metric uses data about users.** Link Cleaner has no telemetry by design: nothing leaves the
machine, no analytics, no account (R11, TB-05)[^brief][^architecture]. So no metric here counts
installs, clicks, active users, cleanings in the wild or satisfaction. Every metric is measured on
our own corpus and our own browser tests, run against a local server: the vitest tables under
`tests/corpus/` play the eval suite's part ([METHOD.md](METHOD.md), gates 5 and on), with the Playwright
specs of the architecture's verification design (EC-01 to EC-11)[^method][^architecture]. What that
costs is said under [blind spots](#what-these-metrics-cannot-see).

**Nothing is measured yet.** No product code, corpus or browser test exists: the sources named on
each card are designed in the architecture and arrive with the phase each card names. No value is
written until `make attest` has accepted it[^owner-run].

## North star

- [NS-01: Tracked links that land clean](metrics/NS-01.md): the share of tracked corpus URLs that,
  opened through the built extension in Chromium, reach the server and the address bar as exactly
  the expected clean URL. Target 1.0. Proves UC-01.

## Drivers

- [DR-01: The core and the browser clean alike](metrics/DR-01.md): DNR parity, `cleanUrl` against
  what the server received, over both corpora. Proves UC-01, UC-03, UC-06.
- [DR-02: The popup's proof matches what was removed](metrics/DR-02.md): the popup scenarios that
  show exactly what happened on the tab. Proves UC-03.
- [DR-03: Site settings hold where they are set and nowhere else](metrics/DR-03.md): the off switch
  and kept parameters, on their host and not beyond it. Proves UC-04, UC-05.
- [DR-04: Wrapped and copied links reach the real, clean target](metrics/DR-04.md): wrappers
  skipped and "Copy clean link". Proves UC-02, UC-06.

## Guardrails

- [GR-01: Links that must not change are left byte for byte](metrics/GR-01.md): the must-not-touch
  corpus and the refused wrapper targets. Guards against winning NS-01 by removing more.
- [GR-02: Every rule entry is proved by a corpus case](metrics/GR-02.md): the share of rule entries
  with a positive case. Guards against winning NS-01 with a smaller corpus.
- [GR-03: Nothing leaves the machine](metrics/GR-03.md): network calls, unjustified permissions and
  synced storage found in a build; target 0.

## How a number is got

Each metric is a share of test cases (or, for GR-03, a count of failures), and its unit is held on
its card: NS-01 and DR-01 count corpus URLs, one navigation each, never names within a URL, since a
URL with k names each removed with probability p lands clean only with probability p^k.

**The convention.** Every test case that feeds a metric starts its title with the metric's id in
brackets, `[NS-01] utm_source on a newsletter link`. One metric's cases are then selected by
`npx vitest run -t "\[GR-02\]"` or `npx playwright test --grep "\[NS-01\]"`, and its rate is passed ÷
total in the reporter's JSON output. A case may feed more than one metric.

### MD-01: The measurement is written as an attested computation with the first test, not now

**Claim:** the two attested computations, a vitest pass rate and a Playwright pass rate over the
cases of one metric id, are written under `docs/computations/` in Phase 1, in the same change as
the first unit test and the first browser spec, with their executor and attester; this gate writes
none.
**Evidence:** no test that feeds a metric exists, Playwright is not yet a dependency, and CI has no
browser job ([PLAN.md](PLAN.md), the verified facts)[^plan]; an attester reads the receipt and the
report of a real run, and none can be produced here.
**Alternative considered:** write both computations and their attesters now, against the reporters'
documented JSON shapes.
**Why rejected:** the attester would be code checked against no run, in a project with no Python
layer; the first real report could prove it wrong, and the project's rule is to see a check fail
before it is trusted.
**How to reverse:** write `docs/computations/corpus-pass-rate.md` and its attester before Phase 1
starts; the metric cards then link to it in place of their "not measured yet" line.

## Considered and rejected

| Considered | Why it is rejected |
|---|---|
| Links cleaned per user per day, active users, retention, uninstall rate | Each needs usage data sent from users' browsers, which the brief forbids and the architecture enforces (TB-05)[^brief]. Not a gap to close later: a choice |
| Store installs and ratings | No listing exists until Phase 7. They are the store's data, not ours, and could inform after publishing, but they move with marketing as much as with quality and decide nothing about a commit. The owner may add one as an outside signal then, never as a gate |
| Satisfaction, uninstrumented ("it works for me") | Nobody can audit it from a dashboard, and URL Cleaner's reviews show that "doesn't work" arrives without saying what was tried[^users] |
| Raw request or navigation counts | There is no server of ours; a test's navigation count is the size of the corpus, which GR-02 already reads with meaning |
| Token counts | Link Cleaner makes no model call; a token count is no product metric for it |
| A share of tracking names removed, over names | It reads better than the address bar looks (the p^k gap); NS-01 counts URLs instead |
| Navigation latency as a gated metric | The audit advised no timing test in the gate (PERF-01); the architecture keeps a budget of 20 ms median added, checked by hand with `p06-wrapper-click-perf.mjs` when the rule shape changes[^audit][^architecture]. It stays a budget, not a metric with an automated source |
| Firefox pass rates | Nothing drives Firefox yet; Phase 6's spike decides. If it finds a route, NS-01, DR-01 and DR-02 each gain a Firefox series, never pooled with Chromium's |

## Dashboard and alert mapping

There is no telemetry and no dashboard service. The panel a reviewer audits is the test report of
the run, and the alert is a red gate: a refused push locally, a failed required check in CI.

| Metric | Panel (where a reviewer reads it) | Alert | From |
|---|---|---|---|
| NS-01 | CI's Chromium job: the Playwright report for `strip.spec.ts` and `parity.spec.ts`, `[NS-01]` cases | The Chromium job fails on the pull request | Phase 1 (one case), Phase 2 (the corpus) |
| DR-01 | The same job, `parity.spec.ts`, `[DR-01]` cases | The Chromium job fails | Phases 1, 2 |
| DR-02 | The same job, `popup.spec.ts`; `make gate`'s vitest output for `tally.test.ts` | Either fails | Phase 4 |
| DR-03 | The same job, `site-switch.spec.ts`, `exemptions.spec.ts`; `make gate` for `exemptions.test.ts`, `rules.test.ts` | Either fails | Phases 4, 5 |
| DR-04 | The same job, `unwrap.spec.ts`, `copy.spec.ts`; `make gate` for `unwrap.test.ts` | Either fails | Phases 3, 4 |
| GR-01 | `make gate`'s vitest output for `must-not-touch.test.ts`, `unwrap.test.ts`; the Chromium job for `parity.spec.ts` | The pre-push hook refuses the push; the CI check fails | Phases 2, 3 |
| GR-02 | `make gate`'s vitest output, the `[GR-02]` coverage test, which lists each entry without a case | The pre-push hook refuses the push | Phase 2 |
| GR-03 | `make gate`'s vitest output for `manifest.test.ts`, `no-network.test.ts` | The pre-push hook refuses the push | Phase 1 (manifest), Phase 7 by the plan (scan) |

## What these metrics cannot see

The architecture's blind spots are theirs too[^architecture]: Chromium only until Phase 6; the
pinned Chromium, not every user's Chrome (a pin move shows as a DR-01 drop); the local server, not a
real site that breaks on a removed name; the menu handler, not the native menu; the first
navigation after a cold start, cleaned but not counted. And one that follows from having no
telemetry: a name that is not on the list is invisible to every metric here. Only a user's report,
turned into a corpus case, shows it.

[^brief]: [BRIEF.md](../BRIEF.md), the quoted brief.
[^method]: [METHOD.md](METHOD.md), the ladder adjusted at kickoff.
[^plan]: [PLAN.md](PLAN.md).
[^users]: [USERS.md](USERS.md).
[^architecture]: [ARCHITECTURE.md](ARCHITECTURE.md), the verification design and its blind spots.
[^audit]: [AUDIT.md](AUDIT.md) and [the performance audit](audit/performance.md).
[^owner-run]: The owner's instructions for this gate run, 2026-11-01.
