---
type: Audit Area
title: "Audit, security: what Link Cleaner's permissions, wrappers and dependencies expose"
description: The security findings of the audit, each reproduced locally, on the host access cleaning needs, decoded wrapper targets, the permissions to leave out, and the npm dependencies.
tags: [audit, security]
status: stable
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-01T20:25:00Z }
sources:
  - id: probes
    resource: probes/harness.mjs
    title: The audit's Chromium probe harness (Playwright 1.63, Chrome for Testing 153)
  - id: perms-list
    resource: https://developer.chrome.com/docs/extensions/reference/permissions-list
    title: Chrome's permission list, with the warning each shows at install
  - id: plan
    resource: /PLAN.md
verified:
  - { by: human:nickharder, at: 2026-11-01T20:50:11Z }
approved_sha256: 01922869dea1436b1549b4aad460f7eb51049d701f7dc9c8b0e03c84bc6e80f5
---

# Security

Link Cleaner has no backend, no account and no secret: what it can expose is what its
permissions let it read and what its content script writes into pages. Every probe below ran
headless in Chromium on 2026-11-01 from `docs/audit/probes/`[^probes]; run one with
`mkdir -p /tmp/lcp && TMPDIR=/tmp/lcp node docs/audit/probes/<probe>.mjs` from the repository root.

## Probes asked

- Confirm which permission set lets a `removeParams` redirect act, and what it does without host access.
- Confirm what a wrapper's decoded target can be, and whether `new URL` refuses the dangerous ones.
- Confirm the dependency tree has no known vulnerability and no unexpected install script.
- Confirm the repository holds no secret, in any commit.

## Findings

### [SEC-01] A decoded wrapper target can be `javascript:` or `data:`, and `new URL` accepts both
- **Severity:** high
- **Location:** `docs/audit/probes/p08-unwrap-parse.mjs`; the content script of Phase 3 in `docs/PLAN.md`
- **Reproduction:** `node docs/audit/probes/p08-unwrap-parse.mjs` prints, for
  `google.com/url?q=javascript%3Aalert(document.domain)`, `{"protocol":"javascript:"}`; for
  `l.facebook.com/l.php?u=data%3Atext%2Fhtml%2C%3Cscript%3E...`, `{"protocol":"data:"}`; for
  `q=%20JaVaScRiPt:alert(1)`, `{"protocol":"javascript:"}` (leading space and mixed case are
  normalised away); a double-encoded target and `//evil.example/` throw `TypeError`.
- **Impact on the project:** a content script that sets `href` from the decoded parameter would
  turn a link on a trusted page into script that runs in that page's origin. Parsing does not
  protect it: the URL parser accepts these schemes.
- **Mitigation:** Phase 3 parses the target with `new URL`, keeps it only when `protocol` is
  exactly `http:` or `https:`, and otherwise leaves the original `href` untouched. One corpus case
  for each scheme above, written before the code, as the plan already lists.

### [SEC-02] Cleaning needs host access to every site, and `declarativeNetRequestWithHostAccess` gets it without the extra warning
- **Severity:** medium
- **Location:** `docs/audit/probes/p03-rules-perms.mjs` (cases c1 to c5)
- **Reproduction:** `TMPDIR=/tmp/lcp node docs/audit/probes/p03-rules-perms.mjs`. With
  `declarativeNetRequest` alone (c1) or `declarativeNetRequestWithHostAccess` alone (c2), the
  server saw `/a?utm_source=x&id=1`: no redirect. With either plus `<all_urls>` (c3, c4) it saw
  `/a?id=1`. With host access to `localhost` only (c5), a visit to `127.0.0.1` stayed dirty.
- **Impact on the project:** a redirect rule acts only where the extension holds host access, so
  `<all_urls>` is the narrowest set that cleans every site; there is no narrower one to choose.
  Chrome's list shows `declarativeNetRequest` with its own warning, "Block content on any page",
  and `declarativeNetRequestWithHostAccess` with none[^perms-list].
- **Mitigation:** the manifest asks for `declarativeNetRequestWithHostAccess` and
  `host_permissions: ["<all_urls>"]`, as Phase 7 of the plan names[^plan]; the permission-list test
  holds it. The store justification cites this probe (see [compliance](compliance.md)).

### [SEC-03] `declarativeNetRequestFeedback` reads browsing history and is meant for unpacked builds
- **Severity:** low
- **Location:** `docs/audit/probes/p04-switch-feedback.mjs` (scenario "no feedback permission")
- **Reproduction:** `TMPDIR=/tmp/lcp node docs/audit/probes/p04-switch-feedback.mjs`: without the
  permission, `getMatchedRules` fails with "The extension must have the
  declarativeNetRequestFeedback permission or have activeTab granted for the specified tab ID";
  with it, it returns rule ids. Chrome's list gives its warning as "Read your browsing history"
  and says it is for unpacked extensions[^perms-list].
- **Impact on the project:** the obvious way to fill the popup's count adds a history warning to
  the install prompt and may not work in the store build.
- **Mitigation:** do not ship it. The popup's list comes another way ([ARCH-03](architecture.md)).

### [SEC-04] No secret, no known vulnerability, one optional install script
- **Severity:** info
- **Location:** `package-lock.json`; every commit
- **Reproduction:** `npm audit` → `found 0 vulnerabilities` across 92 packages (1 prod, 92 dev);
  `npm audit signatures` → 44 packages with verified registry signatures, 23 with attestations;
  `make gate-secrets` → `no leaks found`; the only `hasInstallScript` entry in the lock is
  `node_modules/fsevents` (optional, macOS only).
- **Impact on the project:** nothing to fix now. The build will add esbuild and Playwright
  (Phase 1), whose packages fetch binaries at install.
- **Mitigation:** CI already runs `npm audit --audit-level=high` (`.github/workflows/ci.yml:82`);
  re-run `npm audit` when Phase 1 adds the two dependencies.

[^probes]: The audit's Chromium probe harness, [probes/harness.mjs](probes/harness.mjs).
[^perms-list]: Chrome's permission list, read 2026-11-01.
[^plan]: [PLAN.md](../PLAN.md), Phase 7.
