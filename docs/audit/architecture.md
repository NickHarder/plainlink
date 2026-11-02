---
type: Audit Area
title: "Audit, architecture: how declarativeNetRequest, the popup, the clipboard and Firefox behave"
description: The architecture findings of the audit, each reproduced in headless Chromium or read from MDN's compatibility data, on how redirect rules combine, where an exemption must live, what Firefox lacks, wrappers, the clipboard and the address bar.
tags: [audit, architecture]
status: stable
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-01T20:25:00Z }
sources:
  - id: probes
    resource: probes/harness.mjs
    title: The audit's Chromium probe harness (Playwright 1.63, Chrome for Testing 153)
  - id: bcd
    resource: https://github.com/mdn/browser-compat-data/tree/main/webextensions
    title: MDN browser-compat-data, webextensions, read 2026-11-01
  - id: perms-list
    resource: https://developer.chrome.com/docs/extensions/reference/permissions-list
    title: Chrome's permission list, with the warning each shows at install
  - id: mdn-host
    resource: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/host_permissions
    title: MDN, manifest.json host_permissions
  - id: plan
    resource: /PLAN.md
verified:
  - { by: human:nickharder, at: 2026-11-01T20:50:12Z }
approved_sha256: 0d829f033e8bb173bf02bd5b7085c2888503f063ef4d9801c139ac1e048e5221
---

# Architecture

There is no codebase of Link Cleaner's own to read: the architecture it builds on is the two
browsers' extension platforms. The Chromium facts were reproduced from `docs/audit/probes/`[^probes]
on 2026-11-01 (`mkdir -p /tmp/lcp && TMPDIR=/tmp/lcp node docs/audit/probes/<probe>.mjs`). No
Firefox is installed on this machine, so the Firefox facts are read from MDN's compatibility data[^bcd]
with the command given, and are not reproduced in a running Firefox: Phase 6's spike does that.

## Probes asked

- Confirm how two redirect rules combine on one URL: within a ruleset, and across rulesets.
- Confirm a per-site off switch (an allow rule) and a per-site exemption both work over the global rule.
- Confirm what the extension can learn about a cleaning, for the popup's count and list, in both browsers.
- Confirm DNR alone can unwrap `google.com/url?q=<encoded>`.
- Confirm the clipboard can be written from the service worker's side.
- Confirm the address bar is clean after a typed URL and a link click, and an iframe is cleaned.
- Confirm what Firefox supports of each of these.

## Findings

### [ARCH-01] One ruleset redirects a request once: a second rule never applies to the result
- **Severity:** high
- **Location:** `docs/audit/probes/p05-chain.mjs` (cases A, A2); `docs/audit/probes/p03-rules-perms.mjs` (case a)
- **Reproduction:** `TMPDIR=/tmp/lcp node docs/audit/probes/p05-chain.mjs`. Two rules in one static
  ruleset, one removing `utm_source` and one `fbclid`, on
  `/a?utm_source=x&fbclid=y&t=5&id=1`: the server saw `/a?fbclid=y&t=5&id=1`, matched `r#1` only
  (A). With the `fbclid` rule at priority 2, it saw `/a?utm_source=x&t=5&id=1` (A2).
- **Impact on the project:** a URL with two tracked parameters keeps one when they sit in
  separate rules. A per-host rule (Amazon's `ref_`) that wins on priority replaces the global rule
  for that request instead of adding to it, so the global names would survive on that host.
- **Mitigation:** the build generates one rule per scope carrying the whole list for that scope:
  the global rule, and each per-host rule as the global names plus the host's own. A rule test
  asserts it (`tests/rules.test.ts`, Phase 1 and 2).

### [ARCH-02] A redirect's result is matched again by the extension's other rulesets, so a dynamic exemption over a static rule is undone
- **Severity:** high
- **Location:** `docs/audit/probes/p05-chain.mjs` (cases B to F2); `docs/audit/probes/p04-switch-feedback.mjs` ("keep t on localhost")
- **Reproduction:** in `p05-chain.mjs`, two static rulesets (B) or a dynamic and a static rule
  (C) each remove their parameter: the server saw `/a?t=5&id=1`, both matched. Case D, the plan's
  Phase 5 design (a priority-5 dynamic rule on `localhost` that keeps `t`, over the static global
  rule that removes it): the server saw `/a?id=1`, matched `_dynamic#9` then `r#1`; `t` is gone.
  Case F, both rules dynamic with the global rule carrying `excludedRequestDomains: ["localhost"]`:
  `/a?t=5&id=1` on `localhost` (F) and `/a?id=1` on `127.0.0.1` (F2). Case E, both in one static
  ruleset: `t` kept. The off switch is different: a dynamic `allow` rule at priority 10 left
  `localhost` untouched and `127.0.0.1` cleaned (`p04`, "site off").
- **Impact on the project:** the per-site exemption, which the owner will not cut[^plan], fails as
  the plan describes it. The per-site off switch works as planned.
- **Mitigation:** every redirect rule lives in one ruleset. Since exemptions are the user's data,
  that ruleset is the dynamic one, written by the background from the bundled rule data at install
  and update, with exempted hosts excluded from the broader rule (case F). This is a deviation from
  Phase 1's "static rule" for `docs/ARCHITECTURE.md`'s register; it stays within the 5,000 cap
  ([PERF-02](performance.md)).

### [ARCH-03] Firefox has no getMatchedRules, no badge counter, no offscreen document and no background service worker
- **Severity:** high
- **Location:** `webextensions/api/declarativeNetRequest.json`, `manifest/background.json`, `api/webRequest.json` in MDN's compatibility data; `docs/audit/probes/p09-observe.mjs`
- **Reproduction:** `curl -sS https://raw.githubusercontent.com/mdn/browser-compat-data/main/webextensions/api/declarativeNetRequest.json`
  and read `support.firefox`: `getMatchedRules` false, `setExtensionActionOptions` false,
  `onRuleMatchedDebug` false, `URLTransform.queryTransform` 113, `RuleCondition.excludedRequestDomains`
  113. `manifest/background.json`: `service_worker` Chrome 88, Firefox false; `scripts` Firefox 48.
  `webextensions/api/offscreen.json` answers `404: Not Found`. `webRequest.onBeforeRedirect`:
  Chrome ≤58, Firefox 46. In Chromium, `p09-observe.mjs` logs the DNR redirect through a
  non-blocking `webRequest.onBeforeRedirect` listener, from the tracked URL to the clean one.
- **Impact on the project:** a popup built on `getMatchedRules` or the DNR badge works in Chrome
  only. The background must be a service worker in Chrome and an event page (`background.scripts`)
  in Firefox. Chrome's `webRequest` shows no warning of its own, while `webNavigation`, which also
  sees the original URL (`p04`), shows "Read your browsing history"[^perms-list].
- **Mitigation:** the architecture fills the per-tab list from `webRequest.onBeforeRedirect`
  (observing only, both browsers), running `cleanUrl` on the original URL to name what was removed.
  Phase 6's spike first confirms in Firefox that DNR redirects reach that listener. The manifest is
  built per browser (Phase 6 already plans it).

### [ARCH-04] DNR cannot unwrap a percent-encoded wrapper target
- **Severity:** medium
- **Location:** `docs/audit/probes/p06-wrapper-click-perf.mjs` ("regexSubstitution unwrap")
- **Reproduction:** a regex rule `^http://127\.0\.0\.1:\d+/url\?q=([^&]*)` → `\1`. With
  `q=http%3A%2F%2F127.0.0.1%3A...%2Fdest%3Fid%3D1`, the page stayed on `/url?q=...&sa=D`: no
  redirect. With an unencoded target it went to `/dest?id=2&sa=D`, keeping the wrapper's trailing
  parameter.
- **Impact on the project:** real wrappers encode their target, so DNR cannot skip them; the
  brief's content-script design is the only route.
- **Mitigation:** Phase 3 as planned, with [SEC-01](security.md)'s scheme check. No regex rule is
  needed, which keeps the 1,000 regex cap unused.

### [ARCH-05] From the background, only `execCommand("copy")` in an offscreen document reaches the clipboard
- **Severity:** medium
- **Location:** `docs/audit/probes/p07-clipboard-menu.mjs`; `docs/audit/probes/p01-constants.mjs`
- **Reproduction:** `p01-constants.mjs`: in the service worker `typeof navigator.clipboard` and
  `typeof document` are `"undefined"`; `chrome.offscreen.Reason` has `CLIPBOARD`. In
  `p07-clipboard-menu.mjs`, `navigator.clipboard.writeText` in the offscreen document fails with
  "Document is not focused"; `document.execCommand("copy")` returns `true`, and a page then reads
  `https://example.com/a?id=exec` from the clipboard. `contextMenus.create` with
  `contexts: ["link"]` succeeds.
- **Impact on the project:** "Copy clean link" written the obvious way fails silently. Firefox has
  no offscreen API ([ARCH-03](architecture.md)), but its event page has a document.
- **Mitigation:** Chrome: an offscreen document with reason `CLIPBOARD` and `execCommand("copy")`,
  permissions `offscreen` and `clipboardWrite` (warning "Modify data you copy and paste"[^perms-list]).
  Firefox: the same code in the event page. The browser test reads the clipboard back; it calls
  the menu's handler, since the probe opened no native menu.

### [ARCH-06] The address bar shows the clean URL after a typed URL and a link click, and iframes are cleaned
- **Severity:** info
- **Location:** `docs/audit/probes/p02-semantics.mjs`; `docs/audit/probes/p06-wrapper-click-perf.mjs` ("link click and iframe")
- **Reproduction:** `p02`: `page.goto("/a?utm_source=x&id=7")` → server saw `/a?id=7`, address
  bar `/a?id=7`; `/a?utm_source=x#frag` → address bar `/a#frag`. `p06`: a click on
  `<a href="/b?utm_source=x&id=3">` → `/b?id=3`; `<iframe src="/f?utm_source=x&id=4">` → `/f?id=4`.
- **Impact on the project:** the owner's first differentiator (a clean address bar) holds in
  Chromium with the planned mechanism.
- **Mitigation:** none; the Phase 1 and 2 browser tests keep it.

### [ARCH-07] Without host access to a site, cleaning stops silently
- **Severity:** medium
- **Location:** `docs/audit/probes/p03-rules-perms.mjs` (case c5); MDN `host_permissions`
- **Reproduction:** case c5 (host access to `localhost` only): a visit to `127.0.0.1` reached the
  server as `/a?utm_source=x&id=1`, with no error anywhere. MDN: "most browsers treat
  host_permissions as optional"; from Firefox 127 they show at install, but an update's new host
  permissions do not[^mdn-host].
- **Impact on the project:** a user who limits the extension's site access, in either browser,
  sees tracked links pass with nothing to say why: URL Cleaner's "doesn't work" again.
- **Mitigation:** the popup checks `permissions.contains({ origins: [<tab origin>] })` and says
  when the site is not allowed, with the control to grant it.

[^probes]: The audit's Chromium probe harness, [probes/harness.mjs](probes/harness.mjs).
[^bcd]: MDN browser-compat-data, webextensions, read 2026-11-01.
[^perms-list]: Chrome's permission list, read 2026-11-01.
[^mdn-host]: MDN, manifest.json `host_permissions`, read 2026-11-01.
[^plan]: [PLAN.md](../PLAN.md), Phase 5 and the cut order.
