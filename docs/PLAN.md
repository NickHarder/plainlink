---
type: Plan
title: "Plan: Link Cleaner, from the brief to two stores"
description: The phases that take Link Cleaner from an empty starter to a Chrome and Firefox extension that strips tracking from links, each with its tests, its proof and where the owner acts.
tags: [plan, kickoff]
status: draft
generated: { by: claude-code/2.1.316, at: 2026-11-01T19:39:47Z }
sources:
  - id: brief
    resource: ../BRIEF.md
  - id: owner
    resource: "The owner's answers and messages in the kickoff session, 2026-11-01 (scripts/owner_words.py prints them)"
  - id: reviews
    resource: research/url-cleaner-reviews.md
---

# Context

Link Cleaner is a Manifest V3 browser extension that removes tracking from links automatically:
tracking parameters gone before the request leaves the browser, redirect wrappers skipped, a "Copy
clean link" menu item, a popup with a per-tab count and a per-site off switch, and nothing leaving
the user's machine[^brief]. The brief sets no deadline; this plan's dates are effort in hours, not
calendar days.

The owner asked at kickoff that Link Cleaner **set itself apart from URL Cleaner and do what it does
not**[^owner]. Its store reviews[^reviews] name three gaps, and each is a requirement below:

| URL Cleaner's gap (from its reviews) | What Link Cleaner does | Phase |
|---|---|---|
| Cleans only what you copy; "still garbage in the address bar" (13 of 15 found it helpful) | Cleans every navigation in the network stack, so the address bar is clean | 1, 2 |
| "Doesn't work" / "fails to get rid of UTM", with no way to check | A tested corpus, green before every push, and a popup that lists what it removed on this tab | 2, 4 |
| No way to keep a parameter a site needs ("domains with exempted args (ie. youtube)") | Keep one named parameter on one site, beside the whole-site off switch | 5 |

## Verified facts (2026-11-01)

| Fact | Evidence |
|---|---|
| The repository is the kit's strict TypeScript starter and its gate is green | `make gate` → `lint ok (3 checks)`, `tests ok (1 check)`, `secrets ok`, `green in 3s` |
| No product code exists; `src/index.ts` is the kit's `greetingFor` placeholder | `src/index.ts:12` |
| TypeScript 7, vitest 5, Biome 2.5.15; strict with `noUncheckedIndexedAccess` | `package.json`, `tsconfig.json:6-9` |
| This machine runs Node v22.23.4; `.nvmrc` and CI use Node 26 | `node --version`; `.nvmrc`; `.github/workflows/ci.yml` (`node-version-file`) |
| Playwright 1.63.0 and Chromium (Chrome for Testing 153.0.8010.12) exist on this machine, outside the project; neither is in `package.json` | `/opt/node-tools/node_modules/playwright/package.json`; `chrome --version` |
| No bundler, no Firefox, no `web-ext`, no `geckodriver` on this machine | `which esbuild firefox geckodriver web-ext` finds none; `/opt/pw-browsers` holds only Chromium |
| **The core mechanism works headless:** an unpacked MV3 extension with one static `declarativeNetRequest` rule (`redirect.transform.queryTransform.removeParams: ["utm_source"]`) loaded in headless Chromium, and a local server saw `/a?id=7` for a visit to `/a?utm_source=x&id=7`; the page ended on `/a?id=7` | A throwaway probe in the session's scratchpad (not committed): `launchPersistentContext` with `--load-extension`, output `seen [ '/a?id=7' ]` |
| CI has no browser job yet; it runs `ts-types`, `ts-lint` and the unit tests | `.github/workflows/ci.yml` |
| The kit's eval harness is Python-only and not rendered here; the corpus lives as vitest table tests | `BRIEF.md` ("What is already there"); no `evals/` directory |

Not verified here, and checked first in the phase that needs it: Firefox's support for
`queryTransform.removeParams` and how to drive Firefox with an extension in CI (Phase 6).

# Decisions locked with the owner (2026-11-01)

| Decision | Choice |
|---|---|
| Rule list | Our own, small, every entry covered by a corpus test; revisit if coverage lacks |
| Publishing | Publish: Chrome Web Store, and Firefox Add-ons since Firefox is in scope |
| Browsers | Chrome **and** Firefox |
| Bundler | esbuild |
| Out-of-scope wrappers | t.co, lnkd.in, bit.ly and other server-side shorteners: unwrapping them means fetching them, which is the tracking[^brief] |
| Differentiation from URL Cleaner | Clean address bar, visible proof it worked, per-site parameter exemptions[^owner] |

# Invariants

- **Nothing leaves the machine.** No network request of the extension's own: no telemetry, no
  remote rules, no account. A test asserts the built bundle contains no `fetch`, `XMLHttpRequest`
  or remote URL outside the rule data.
- **A cleaned URL never changes where the page goes.** The must-not-touch corpus is green before
  every push.
- **The per-site off switch always works**, and so does a per-site parameter exemption once it
  exists.
- **Every removal is visible:** the user can see on the popup what was removed on this tab.
- **Tests run offline:** unit and corpus tests in seconds; the browser tests against a local server
  only.
- Strict TypeScript, no backend.

# Phases

## Phase 0: kickoff and the gates

The gate ladder in [METHOD.md](METHOD.md), each gate kept short: audit (the Chrome and Firefox
extension platforms and store policies; there is no existing system), personas (which must use
[URL Cleaner's reviews](research/url-cleaner-reviews.md)), architecture, key metrics.

- **Files:** `docs/PLAN.md`, `docs/METHOD.md`, `docs/DELIVERABLES.md`, `docs/AUDIT.md`,
  `docs/USERS.md`, `docs/ARCHITECTURE.md`, `docs/KEY_METRICS.md`, `docs/metrics/`
- **Tests and eval cases:** none; the bundle check holds the documents
- **Verify:** `make gate`; `make trace`
- **Effort:** about 1 hour
- **Cost:** no cost, no model calls beyond this session
- **You act:** approve `docs/PLAN.md`, `docs/METHOD.md` and `docs/DELIVERABLES.md` (approval)
- **You act:** approve each gate document as it lands (approval)

## Phase 1: tracer bullet, `utm_source` stripped end to end

One feature, thin: a visit to a URL with `utm_source` reaches the server without it, and the
address bar shows the clean URL. Layers crossed: rule data → the pure `cleanUrl` core → the DNR
rule generated from the same data at build → `manifest.json` → the esbuild build into `dist/` →
a unit test → a browser test in Chromium → the gate → CI. No model call, no storage, no deploy yet.

- **Tests and eval cases (written first, seen to fail):**
  - `tests/clean-url.test.ts`: `cleanUrl("https://ex.com/a?utm_source=x&id=7")` returns
    `{ url: "https://ex.com/a?id=7", removed: ["utm_source"] }`
  - `tests/rules.test.ts`: the generated DNR rule removes exactly the params in the rule data
  - `tests/e2e/strip.spec.ts`: Playwright loads `dist/` in Chromium, visits a local server URL
    with `utm_source`, asserts the server saw it without, and the page URL is clean
- **Files:** `src/rules/data.ts`, `src/core/clean-url.ts`, `scripts/build.ts` (esbuild, writes
  `dist/manifest.json` and `dist/rules.json`), `src/manifest.ts`, `src/background.ts`,
  `playwright.config.ts`, `scripts/checks.conf` (a `ts-e2e` check), CI job installing Playwright's
  Chromium; `src/index.ts` placeholder removed
- **Verify:** `npm run build && make gate`; `make check C=ts-e2e`; CI green on the pull request
- **Effort:** about 3 hours
- **Cost:** no cost, no model calls
- **You act:** `npm ci` on your machine adds esbuild and Playwright as dev dependencies (install)
- **You act:** push the branch and open the pull request (push)
- **You act:** load `dist/` unpacked in your Chrome once and open a tracked link (on your machine)

## Phase 2: the parameter list and the corpus

The product's quality bar, and the answer to "doesn't work": global params (utm_*, fbclid, gclid,
dclid, gbraid, wbraid, msclkid, mc_cid, mc_eid, igshid, _hsenc, _hsmi, yclid, oly_*, vero_*, ...)
and per-host params (Amazon `ref_`, `pd_rd_*`; YouTube and Spotify `si`).

- **Tests and eval cases (written first):** `tests/corpus/tracked.test.ts`, a table of real-shaped
  tracked URLs → expected clean URL; `tests/corpus/must-not-touch.test.ts`, URLs left byte for byte
  (a functional `ref`, a signed URL, OAuth `state`/`code`, fragments, encoded values, a
  `utm_`-looking value inside another param); a browser test that the address bar is clean after a
  typed URL and after a link click
- **Files:** `src/rules/data.ts` (global and per-host lists), `src/core/clean-url.ts`,
  `scripts/build.ts` (per-host DNR rules), the corpus files
- **Verify:** `make gate`; `make check C=ts-e2e`; the generated rule count is printed and stays under
  Chrome's static rule limit
- **Effort:** about 2 hours
- **Cost:** no cost, no model calls

## Phase 3: redirect wrappers skipped

For known wrapper hosts (google.com/url?q=, l.facebook.com/l.php?u=, youtube.com/redirect?q=, ...),
the content script decodes the target, requires `http:` or `https:`, cleans it, and rewrites the
`href` (also on `mousedown`/`auxclick` for links built late). Never `javascript:` or `data:`.

- **Tests and eval cases (written first):** `tests/core/unwrap.test.ts`, one case per wrapper, plus
  `javascript:`, `data:`, double-encoded and malformed targets refused; a browser test on a local
  page with wrapped links that lands on the real destination
- **Files:** `src/core/unwrap.ts`, `src/rules/wrappers.ts`, `src/content.ts`, manifest content-script
  entry
- **Verify:** `make gate`; `make check C=ts-e2e`
- **Effort:** about 2 hours
- **Cost:** no cost, no model calls

## Phase 4: copy clean link, and a popup that shows its work

The context menu "Copy clean link", and a popup with the count of links cleaned on this tab, the
list of what was removed (the proof URL Cleaner's users could not get), and "off on this site",
which adds a DNR allow rule for the host and stops the content script there.

- **Tests and eval cases (written first):** unit tests for the per-tab tally and the allow-rule
  builder; browser tests: the menu item copies the clean URL; the popup shows the count and the
  removed names after a tracked visit; with the site off, a tracked URL on it is left alone and
  on another site is still cleaned
- **Files:** `src/background.ts` (menu, tally), `src/offscreen.ts` or the content script for the
  clipboard, `src/popup/`, `src/core/site-switch.ts`, manifest permissions
- **Verify:** `make gate`; `make check C=ts-e2e`
- **Effort:** about 3 hours
- **Cost:** no cost, no model calls
- **You act:** the popup's wording and look (creative)

## Phase 5: keep a parameter on a site

Beyond the whole-site switch: keep one named parameter on one site (`t` on youtube.com), from the
popup, stored in `chrome.storage.sync`, applied as a higher-priority dynamic DNR rule and in
`cleanUrl`. This is the request URL Cleaner's reviewers left unanswered.

- **Tests and eval cases (written first):** unit tests that an exemption keeps exactly that param on
  that host and its subdomains and nowhere else; a browser test with `t` kept on one host and removed
  on another
- **Files:** `src/core/exemptions.ts`, `src/background.ts`, `src/popup/`
- **Verify:** `make gate`; `make check C=ts-e2e`
- **Effort:** about 2 hours
- **Cost:** no cost, no model calls
- **You act:** the exemption control's wording (creative)

## Phase 6: Firefox

The same build for Firefox: a Firefox manifest variant (`background.scripts`,
`browser_specific_settings.gecko.id`), the same rule data. It starts with a one-hour spike that
settles the two unverified facts: Firefox's `removeParams` support, and an automated way to load the
extension in Firefox (Playwright's Firefox cannot load extensions; the candidates are `web-ext` with
geckodriver). If no automated route works, Firefox gets `web-ext lint` and the unit corpus in the
gate and a manual check, and that is recorded as a deviation.

- **Tests and eval cases (written first):** a manifest test that the Firefox variant is valid;
  `web-ext lint dist-firefox/` in the gate; the strip test run in Firefox if the spike finds a route
- **Files:** `scripts/build.ts` (`--target firefox`), `src/manifest.ts`, `scripts/checks.conf`, CI job
- **Verify:** `make gate`; `npx web-ext lint -s dist-firefox`
- **Effort:** about 3 hours
- **Cost:** no cost, no model calls
- **You act:** decide how Firefox is proved if the spike finds no automated route (decision)
- **You act:** load it in your Firefox once and open a tracked link (on your machine)

## Phase 7: hardening and the two stores

Minimal permissions, each justified (`declarativeNetRequestWithHostAccess`, `contextMenus`,
`storage`, `offscreen` if used, host access `<all_urls>` for redirect rules and the content
script); a privacy policy (no data collected); listing text; icons; minified, never obfuscated code;
the no-network invariant test.

- **Tests and eval cases (written first):** a manifest test that the permission list is exactly the
  justified set; the no-network bundle scan; the full corpus and browser suites
- **Files:** `store/` listing text and icons, the privacy policy as a concept under `docs/`,
  `src/manifest.ts`, a zip step in `scripts/build.ts`
- **Verify:** `make gate`; `npm run build -- --zip` produces both store packages
- **Effort:** about 2 hours
- **Cost:** the Chrome Web Store's one-time developer registration fee (the amount the store shows
  at registration); no model calls
- **You act:** register a Chrome Web Store developer account and pay its fee (paid, account)
- **You act:** register a Firefox Add-ons developer account (account)
- **You act:** approve the listing text and icons (creative)
- **You act:** submit to both stores (deploy)

# Cut order

First to go if time runs short:

1. Popup counts (keep the list of what was removed and the per-site switch).
2. Per-host parameter rules (keep the global list).
3. Automated Firefox browser tests (keep `web-ext lint`, the unit corpus and a manual check).
4. Firefox Add-ons submission (keep Chrome Web Store).
5. Chrome Web Store submission (unpacked install still works).

Never cut: the invariants, the clean address bar, the must-not-touch corpus, per-site parameter
exemptions (the owner's differentiator).

# Budget

No model calls in any phase: no cost there. The only money is the Chrome Web Store's one-time
developer fee in Phase 7, the owner's to pay.

# Verification

```bash
make gate                 # types, lint, unit and corpus tests, secrets, the bundle check
make check C=ts-e2e       # the extension loaded in Chromium against a local server
npm run build             # dist/ (Chrome) and, from Phase 6, dist-firefox/
```

And the live check: load `dist/` unpacked, open a link with `utm_source`, see the clean address bar
and the popup's list.

# Not doing, and why

- **Server-side shorteners** (t.co, lnkd.in, bit.ly): unwrapping them means fetching them, which is
  the tracking.
- **ClearURLs' rule list:** the owner chose our own, tested list.
- **Remote rule updates:** they would break "nothing leaves my machine"; new rules ship in releases.
- **Safari and other browsers:** not in the brief.
- **Vite:** the owner chose esbuild.

[^brief]: [BRIEF.md](../BRIEF.md), the quoted brief.
[^owner]: The owner's answers and messages in the kickoff session, 2026-11-01.
[^reviews]: [URL Cleaner's reviews](research/url-cleaner-reviews.md).
