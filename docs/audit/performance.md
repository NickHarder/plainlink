---
type: Audit Area
title: "Audit, performance: what a cleaning redirect costs and how far the platform's limits are"
description: The performance findings of the audit, reproduced in headless Chromium, on the time a removeParams redirect adds, the rule and storage limits against the plan's needs, and a start-up race in observation.
tags: [audit, performance]
status: stable
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-01T20:25:00Z }
sources:
  - id: probes
    resource: probes/harness.mjs
    title: The audit's Chromium probe harness (Playwright 1.63, Chrome for Testing 153)
  - id: dnr-ref
    resource: https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest
    title: Chrome's declarativeNetRequest reference
verified:
  - { by: human:nickharder, at: 2026-11-01T20:50:12Z }
approved_sha256: 033aa83e2999765c41f32306a2dcf636ed2c245c15cc3b2ef43a84e9a5a04910
---

# Performance

Link Cleaner has no server and no data volume: what bounds it is the time a cleaning redirect adds
to a navigation, and the browser's limits on rules and storage. Each probe ran on 2026-11-01 from
`docs/audit/probes/`[^probes] with `mkdir -p /tmp/lcp && TMPDIR=/tmp/lcp node
docs/audit/probes/<probe>.mjs`.

## Probes asked

- Confirm what one redirect costs a navigation, against no extension.
- Confirm the rule limits and the storage quotas from the running browser, not from memory.
- Confirm one rule can carry the whole parameter list.
- Confirm the first navigation after the extension loads is cleaned, and observed.

## Findings

### [PERF-01] A cleaning redirect adds about 8 ms to a navigation on a local server
- **Severity:** info
- **Location:** `docs/audit/probes/p06-wrapper-click-perf.mjs`
- **Reproduction:** `TMPDIR=/tmp/lcp node docs/audit/probes/p06-wrapper-click-perf.mjs`: 200
  navigations to `/a?utm_source=x&id=<n>` took a median of 28.0 ms (p95 36.1 ms) with the
  extension and 19.9 ms (p95 26.4 ms) without it, which leaves the parameter in place. The run
  before it gave 27.6 and 20.6 ms. `p09-observe.mjs` shows the redirect is an internal 307.
- **Impact on the project:** no latency budget is at risk. The added cost is one redirect inside
  the browser, before any network round trip, and does not grow with the length of the list.
- **Mitigation:** none needed. The e2e suite needs no timing assertion.

### [PERF-02] The limits are far above the plan's need, except the 5,000 cap on dynamic redirect rules
- **Severity:** info
- **Location:** `docs/audit/probes/p01-constants.mjs`; `docs/audit/probes/p03-rules-perms.mjs` (case b)
- **Reproduction:** `p01-constants.mjs` reads from Chromium 153:
  `GUARANTEED_MINIMUM_STATIC_RULES` 30000, `MAX_NUMBER_OF_DYNAMIC_RULES` 30000,
  `MAX_NUMBER_OF_UNSAFE_DYNAMIC_RULES` 5000, `MAX_NUMBER_OF_REGEX_RULES` 1000,
  `MAX_NUMBER_OF_ENABLED_STATIC_RULESETS` 50; `storage.sync` `QUOTA_BYTES` 102400,
  `QUOTA_BYTES_PER_ITEM` 8192, `MAX_ITEMS` 512, `MAX_WRITE_OPERATIONS_PER_MINUTE` 120;
  `storage.session` and `storage.local` 10485760 bytes. `p03-rules-perms.mjs` case b: one rule
  with 1,001 names in `removeParams` loads and removes `p999` and `utm_source`.
- **Impact on the project:** a redirect is an "unsafe" rule; only block, allow,
  allowAllRequests and upgradeScheme are "safe"[^dnr-ref]. So the dynamic redirect rules that
  per-site exemptions need share a cap of 5,000, not 30,000. The plan needs one rule for the
  global list plus one for each host with its own list or an exemption: tens, not thousands.
- **Mitigation:** the architecture keeps one rule per scope, carrying the whole list
  ([ARCH-01](architecture.md)). The exemption control refuses a new one past a count well under
  5,000, and the build prints the rule count, as Phase 2 already plans.

### [PERF-03] A listener can miss the first navigation after the extension loads
- **Severity:** low
- **Location:** `docs/audit/probes/p09-observe.mjs` (`SETTLE_MS`)
- **Reproduction:** with `SETTLE_MS=0`, four runs of `p09-observe.mjs` logged the redirect in two
  and nothing in two; with the default 1,500 ms, five of five logged
  `{"from":"/a?utm_source=x&fbclid=y&id=1","to":"/a?id=1","statusCode":307}`. The DNR rule itself
  cleaned the first navigation in every probe run (`p02` to `p06`).
- **Impact on the project:** cleaning does not depend on the service worker, but the popup's tally
  does. A browser test that navigates before the worker has registered its listeners will be
  flaky, and a tally can miss the first navigation after the browser starts.
- **Mitigation:** the e2e suite waits for a ready signal from the worker before it navigates.
  The architecture says what the popup shows when the tally may be incomplete.

[^probes]: The audit's Chromium probe harness, [probes/harness.mjs](probes/harness.mjs).
[^dnr-ref]: Chrome's declarativeNetRequest reference, read 2026-11-01.
