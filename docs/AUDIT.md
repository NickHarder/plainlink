---
type: Audit
title: "Audit: the extension platforms and stores Link Cleaner builds on"
description: What the Chrome and Firefox Manifest V3 platforms, the two stores' policies and the npm dependencies mean for Link Cleaner, from probes run in headless Chromium and the stores' own pages, with what each finding changes in the plan.
tags: [audit, gate]
status: stable
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-01T20:30:00Z }
sources:
  - id: plan
    resource: PLAN.md
  - id: brief
    resource: ../BRIEF.md
  - id: method
    resource: METHOD.md
verified:
  - { by: human:nickharder, at: 2026-11-01T20:50:11Z }
approved_sha256: c95700b842ddfb254f3cf83e530e989fe907593ba79c6bb0b6a0c16b100183cd
---

# Audit: the extension platforms and stores Link Cleaner builds on

**Scope:** `make kit-files` exited 3 (copier is not installed, and this audit installs nothing), so
the kit's files could not be sorted and every file was audited: all 121 tracked files at commit
`4d16d7e` (kit v0.33.2) by the secrets scan and a sweep for secrets and network calls, and the 10
files changed since the kit's render commit `726f2fd` read whole. No product code exists:
`src/index.ts` is the kit's placeholder. Link Cleaner has no system of its own, so the audit is of
what it builds on, as gate 1 of [METHOD.md](METHOD.md) says[^method]: the Chrome and Firefox
Manifest V3 platforms, both stores' review policies, and the npm dependencies.

How it was done: nine probes in `docs/audit/probes/`, each an MV3 extension loaded in headless
Chromium 153 (Playwright 1.63) against a local server; a rule-data profile,
`docs/audit/rule_data_profile.mjs`; MDN's compatibility data for Firefox, which is not installed
here; and the stores' policy pages, fetched and quoted. Every finding below was reproduced.

## Summary

The core mechanism works: a `declarativeNetRequest` rule with `queryTransform.removeParams` cleans
the request before it leaves the browser, and the address bar shows the clean URL after a typed URL,
a link click and inside an iframe ([ARCH-06](audit/architecture.md)). It costs about 8 ms a navigation
locally ([PERF-01](audit/performance.md)), and every limit is far above the plan's need
([PERF-02](audit/performance.md)). The dependencies have no known vulnerability and the repository
no secret ([SEC-04](audit/security.md)).

Four findings change how the plan builds what it promises.

**Rules do not add up the way the plan assumes.** Within one ruleset Chrome redirects a request
once, so two parameters in two rules leave one behind ([ARCH-01](audit/architecture.md)). Across
rulesets the redirected URL is matched again, so the plan's Phase 5 exemption, a dynamic rule over
the static global rule, is undone: `t` is stripped after the exemption kept it
([ARCH-02](audit/architecture.md)). Exemptions, the owner's differentiator, need every redirect rule
in one dynamic ruleset, each scope's rule carrying its whole list. The off switch, an allow rule,
works as planned.

**The plan's list, as written, cleans almost nothing.** `removeParams` matches exact,
case-sensitive names: `utm_*` removes no `utm_` parameter ([DQ-01](audit/data-quality.md)). The
`utm_` family must be written out, the other patterns dropped until their names are sourced, and
`cleanUrl` must match names exactly as DNR does, or the popup and the copied link will disagree with
the address bar ([DQ-02](audit/data-quality.md), [DQ-03](audit/data-quality.md)). No planned name
collides with a documented functional one ([DQ-04](audit/data-quality.md)).

**Firefox lacks what the popup would lean on.** It has no `getMatchedRules`, no DNR badge, no
offscreen document and no background service worker ([ARCH-03](audit/architecture.md)). The
per-tab list should come from a passive `webRequest.onBeforeRedirect` listener, which sees the DNR
redirect in Chromium and has no install warning of its own; Phase 6 confirms it in Firefox. The
clipboard needs `execCommand("copy")` in an offscreen document in Chrome
([ARCH-05](audit/architecture.md)). Wrapper targets must be checked for `http:` or `https:`:
`javascript:` and `data:` parse as valid URLs ([SEC-01](audit/security.md)).

**Both stores ask for more than the plan has.** Firefox Add-ons requires every new extension to
declare `data_collection_permissions` (`none` included) and wants the source and build steps of a
bundled build ([CMP-01](audit/compliance.md), [CMP-02](audit/compliance.md)). The Chrome Web Store
counts URLs handled only on the device as user data to disclose, so "no data collected" is not the
right disclosure ([CMP-03](audit/compliance.md)). `<all_urls>` is the narrowest host access that
cleans every site and lengthens review ([SEC-02](audit/security.md),
[CMP-04](audit/compliance.md)), and without it cleaning stops silently
([ARCH-07](audit/architecture.md)).

One point needs the owner, at the architecture gate rather than now: `storage.sync` carries the
exempted sites to Google's or Mozilla's account sync when the user syncs. The extension makes no
request of its own, but the brief's "nothing leaves my machine" is then not literally true
([CMP-05](audit/compliance.md)).

What this audit could not show: Firefox's behaviour in a running browser, a store install, real
sites, and account sync. Phase 6's spike and the owner's manual checks cover them.

## How this changes the plan

| Finding | The decision it forces |
|---|---|
| [ARCH-01](audit/architecture.md) | The build writes one redirect rule per scope with the whole list; a per-host rule is the global names plus the host's own |
| [ARCH-02](audit/architecture.md) | All redirect rules in the dynamic ruleset, written by the background from the bundled data at install and update; exempted hosts excluded from the broader rule. A deviation from Phase 1's static rule, for the architecture's register |
| [ARCH-03](audit/architecture.md) | The popup's list from `webRequest.onBeforeRedirect` and `cleanUrl`, not `getMatchedRules`; a manifest per browser; Phase 6's spike adds "DNR redirects reach `onBeforeRedirect` in Firefox" |
| [ARCH-04](audit/architecture.md) | Confirms the content-script unwrapping of Phase 3; no regex rule |
| [ARCH-05](audit/architecture.md) | Phase 4 copies through an offscreen document with `execCommand`; `clipboardWrite` and `offscreen` join the permission list |
| [ARCH-06](audit/architecture.md) | Changes nothing: the clean address bar holds |
| [ARCH-07](audit/architecture.md) | The popup says when the site is not allowed, and offers to grant it |
| [SEC-01](audit/security.md) | Phase 3 accepts a target only when its parsed protocol is `http:` or `https:`; corpus cases for `javascript:`, `data:`, mixed case and double encoding |
| [SEC-02](audit/security.md) | `declarativeNetRequestWithHostAccess` with `<all_urls>`, not `declarativeNetRequest` |
| [SEC-03](audit/security.md) | `declarativeNetRequestFeedback` is not shipped |
| [SEC-04](audit/security.md) | Changes nothing; `npm audit` again when Phase 1 adds esbuild and Playwright |
| [PERF-01](audit/performance.md) | Changes nothing: no timing assertion needed |
| [PERF-02](audit/performance.md) | Exemptions capped well under 5,000 dynamic redirect rules |
| [PERF-03](audit/performance.md) | The e2e suite waits for the worker's ready signal before it navigates |
| [DQ-01](audit/data-quality.md) | Rule data holds exact names only; `utm_` written out from Google's list; `oly_`, `vero_`, `pd_rd_` out until sourced and tested |
| [DQ-02](audit/data-quality.md) | `cleanUrl` matches raw, case-sensitive names, never through `URLSearchParams` decoding |
| [DQ-03](audit/data-quality.md) | `cleanUrl` reproduces DNR's `f` → `f=` and `;` behaviour; the corpus has a case of each |
| [DQ-04](audit/data-quality.md) | The functional names become must-not-touch cases, and a test keeps them off the global list |
| [CMP-01](audit/compliance.md) | The Firefox manifest carries `gecko.id` and `data_collection_permissions: { required: ["none"] }`, minimum Firefox 140 |
| [CMP-02](audit/compliance.md) | Phase 7 adds a source archive and a deterministic build; the Firefox bundle is not minified |
| [CMP-03](audit/compliance.md) | The privacy policy and store form disclose browsing activity handled on the device only |
| [CMP-04](audit/compliance.md) | Each permission's justification cites its probe; no permission before its slice |
| [CMP-05](audit/compliance.md) | The owner chooses `storage.local` or `storage.sync`, at the architecture gate |
| [CMP-06](audit/compliance.md) | Phase 7 reads the Firefox policies in force on the day it submits |

## Security

Full findings: [audit/security.md](audit/security.md).

| Id | Severity | Finding | Response |
|---|---|---|---|
| SEC-01 | high | Decoded wrapper targets can be `javascript:` or `data:`, and parse | Allow `http:` and `https:` only, after parsing |
| SEC-02 | medium | Redirects act only with host access; `<all_urls>` is the narrowest set | `declarativeNetRequestWithHostAccess` + `<all_urls>` |
| SEC-03 | low | The feedback permission warns of history and is for unpacked builds | Not shipped |
| SEC-04 | info | 0 vulnerabilities, no secret, one optional install script | Re-audit when Phase 1 adds dependencies |

## Performance

Full findings: [audit/performance.md](audit/performance.md).

| Id | Severity | Finding | Response |
|---|---|---|---|
| PERF-01 | info | A redirect adds about 8 ms a navigation locally | None |
| PERF-02 | info | Limits far above need; dynamic redirect rules capped at 5,000 | Cap exemptions; print the rule count |
| PERF-03 | low | A listener can miss the first navigation after load | Tests wait for a ready signal |

## Architecture

Full findings: [audit/architecture.md](audit/architecture.md).

| Id | Severity | Finding | Response |
|---|---|---|---|
| ARCH-01 | high | One ruleset redirects a request once | One rule per scope, whole list |
| ARCH-02 | high | Another ruleset re-matches the result; the planned exemption is undone | All redirect rules dynamic, in one ruleset |
| ARCH-03 | high | Firefox lacks getMatchedRules, the badge, offscreen and service workers | `webRequest.onBeforeRedirect`; a manifest per browser |
| ARCH-04 | medium | DNR cannot unwrap an encoded wrapper target | Content script, as planned |
| ARCH-05 | medium | Only `execCommand` in an offscreen document reaches the clipboard | Offscreen + `execCommand` in Chrome |
| ARCH-06 | info | Address bar clean after typed URL, click and iframe | None |
| ARCH-07 | medium | Without host access, cleaning stops silently | The popup says so |

## Data quality

Full findings: [audit/data-quality.md](audit/data-quality.md). There is no dataset: the area profiles
the rule data instead, with [audit/rule_data_profile.mjs](audit/rule_data_profile.mjs), run as
`node docs/audit/rule_data_profile.mjs`.

| Id | Severity | Finding | Response |
|---|---|---|---|
| DQ-01 | high | Four planned entries are patterns; DNR removes exact names only | Exact names; `utm_` written out |
| DQ-02 | medium | Case variants and encoded names are not removed | `cleanUrl` matches as DNR does |
| DQ-03 | medium | A removal turns `f` into `f=` and drops a `;` pair whole | `cleanUrl` and the corpus mirror it |
| DQ-04 | info | No planned name is functional on a documented site | Functional names kept off by a test |

## Compliance

Full findings: [audit/compliance.md](audit/compliance.md). No model provider, no backend, no log
and no retention: that part of the area does not apply.

| Id | Severity | Finding | Response |
|---|---|---|---|
| CMP-01 | high | Firefox requires `data_collection_permissions` of every new extension | `required: ["none"]` in the Firefox manifest |
| CMP-02 | high | Firefox wants the source and build steps of a bundled build | Source archive, deterministic build |
| CMP-03 | medium | The Chrome Web Store counts URLs handled on the device as user data | Disclose local-only handling |
| CMP-04 | medium | Broad host access lengthens review; narrowest set required | A justification per permission |
| CMP-05 | medium | `storage.sync` syncs exempted sites through the vendor's account | Owner's choice at the architecture gate |
| CMP-06 | info | Firefox's policies change on 1 December 2026 | Re-read before submitting |

## Test-data defense

The probes use no real user data: a local HTTP server on `127.0.0.1` (and `localhost`, as a second
host) and URLs written for the probe, so nothing reaches the network and every run is the same. Re-run
any probe with `mkdir -p /tmp/lcp && TMPDIR=/tmp/lcp node docs/audit/probes/<probe>.mjs`; the
profile with `node docs/audit/rule_data_profile.mjs`. Their flaws become product risks in three
places: the profile models DNR instead of running it, so the Phase 2 browser test, not the model,
is the proof; the local server is not a real site, so a site that breaks on a removed parameter only
shows in use, which the off switch and exemptions answer; and the timings are local, with no network
in them. What they cannot show: Firefox in a running browser, an install from either store, a
user's account sync, and the Chrome Web Store's handling of `declarativeNetRequestFeedback`.

[^method]: [METHOD.md](METHOD.md), gate 1.
