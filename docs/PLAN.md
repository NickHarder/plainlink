---
type: Plan
title: "Plan: Plainlink, from the brief to two stores"
description: The phases that take Plainlink from an empty starter to a Chrome and Firefox extension that strips tracking from links, each with its tests, its proof and where the owner acts.
tags: [plan, kickoff]
status: stable
generated: { by: claude-code/2.1.318, at: 2026-11-04T16:53:40Z }
sources:
  - id: brief
    resource: ../BRIEF.md
  - id: owner
    resource: "The owner's answers and messages in the kickoff session, 2026-11-01 (scripts/owner_words.py prints them)"
  - id: reviews
    resource: research/url-cleaner-reviews.md
verified:
  - { by: human:nickharder, at: 2026-11-01T20:50:10Z }
approved_sha256: bd6656d8b87ecbe3d6a6b6b95dac3c8dd3cbbbf8dd518850627dfd7ef86da2aa
---

# Context

Plainlink is a Manifest V3 browser extension that removes tracking from links automatically:
tracking parameters gone before the request leaves the browser, redirect wrappers skipped, a "Copy
clean link" menu item, a popup with a per-tab count and a per-site off switch, and nothing leaving
the user's machine[^brief]. The brief sets no deadline; this plan's dates are effort in hours, not
calendar days.

The owner asked at kickoff that Plainlink **set itself apart from URL Cleaner and do what it does
not**[^owner]. Its store reviews[^reviews] name three gaps, and each is a requirement below:

| URL Cleaner's gap (from its reviews) | What Plainlink does | Phase |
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
| Publishing | Publish: Chrome Web Store first; Firefox Add-ons and Microsoft Edge Add-ons after the Chrome release (2026-11-04) |
| Browsers | Chrome **and** Firefox; from 2026-11-04, Chrome only for the first release, with Firefox, Firefox for Android and Edge kept on the branch `browsers/firefox-edge` until after it (ARCHITECTURE.md, DV-20) |
| Bundler | esbuild |
| Name and icon (2026-11-04) | Plainlink, with a web address (a pill holding "://") whose tracking tail scissors snip off; "Link Cleaner" is taken several times over in both stores. The repository keeps its name `link-cleaner` until the owner renames it |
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
address bar shows the clean URL. Layers crossed: rule data → the pure `cleanUrl` core → the pure
rule builder → the background, which writes the dynamic DNR rule from the same data at install and
start-up → `manifest.json` → the esbuild build into `dist/` → a unit test → a browser test in
Chromium → the gate → CI. No model call, no storage, no deploy yet. All redirect rules are dynamic,
not static, so that Phase 5's exemptions hold ([ARCHITECTURE.md](ARCHITECTURE.md), `DV-01`).

- **Tests and eval cases (written first, seen to fail):**
  - `tests/clean-url.test.ts`: `cleanUrl("https://ex.com/a?utm_source=x&id=7")` returns
    `{ url: "https://ex.com/a?id=7", removed: ["utm_source"] }`
  - `tests/rules.test.ts`: the rule builder's global rule removes exactly the params in the rule
    data, for `main_frame` and `sub_frame`, and no name holds a `*`
  - `tests/e2e/strip.spec.ts`: Playwright loads `dist/` in Chromium, waits until the service
    worker reports the dynamic rule present (the ready signal), visits a local server URL with
    `utm_source`, asserts the server saw exactly `cleanUrl`'s result, and the page URL is clean
- **Files:** `src/rules/data.ts`, `src/core/clean-url.ts`, `src/core/dnr-rules.ts` (the rule
  builder), `scripts/build.ts` (esbuild, writes `dist/manifest.json`; no static ruleset),
  `src/manifest.ts`, `src/background.ts` (writes the dynamic ruleset at `onInstalled` and
  `onStartup`),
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
dclid, gbraid, wbraid, msclkid, mc_cid, mc_eid, igshid, _hsenc, _hsmi, yclid, ...)
and per-host params (Amazon `ref_`; YouTube and Spotify `si`). Every entry is an exact name:
`removeParams` takes no pattern, so the `utm_` family is the nine names Google Analytics documents,
written out, and `oly_*`, `vero_*` and `pd_rd_*` stay out until each name has a source and a corpus
case ([DQ-01](audit/data-quality.md), `DV-04`). Each per-host rule carries the global names plus the
host's own, and the global rule excludes that host ([ARCH-01](audit/architecture.md), `DV-03`).
`cleanUrl` matches raw, case-sensitive names and copies DNR's `f` → `f=` and `;` behaviour
([DQ-02](audit/data-quality.md), [DQ-03](audit/data-quality.md), `DV-05`).

- **Tests and eval cases (written first):** `tests/corpus/tracked.test.ts`, a table of real-shaped
  tracked URLs → expected clean URL; `tests/corpus/must-not-touch.test.ts`, URLs left byte for byte
  (a functional `ref`, a signed URL, OAuth `state`/`code`, fragments, encoded values, a
  `utm_`-looking value inside another param, `UTM_SOURCE` and `utm%5Fsource` left as they are), a
  case of `f` → `f=` and of a `;` pair, and a test that no functional name is on the global list;
  `tests/e2e/parity.spec.ts`, every corpus URL through Chromium with the server seeing exactly
  `cleanUrl`'s result; a browser test that the address bar is clean after a typed URL, a link click
  and in an iframe
- **Files:** `src/rules/data.ts` (global and per-host lists), `src/core/clean-url.ts`,
  `src/core/dnr-rules.ts` (per-host rules), the corpus files, `tests/e2e/parity.spec.ts`
- **Verify:** `make gate`; `make check C=ts-e2e`; the rule count is printed and stays far under the
  5,000 dynamic redirect rules Chrome allows ([PERF-02](audit/performance.md))
- **Effort:** about 2 hours
- **Cost:** no cost, no model calls

## Phase 3: redirect wrappers skipped

For known wrapper hosts (google.com/url?q=, l.facebook.com/l.php?u=, youtube.com/redirect?q=, ...),
the content script decodes the target, requires `http:` or `https:`, cleans it, and rewrites the
`href` (also on `mousedown`/`auxclick` for links built late). Never `javascript:` or `data:`.

- **Tests and eval cases (written first):** `tests/core/unwrap.test.ts`, one case per wrapper, plus
  `javascript:`, `data:`, mixed-case, leading-space, double-encoded and malformed targets refused
  ([SEC-01](audit/security.md)); a browser test on a local
  page with wrapped links that lands on the real destination
- **Files:** `src/core/unwrap.ts`, `src/rules/wrappers.ts`, `src/content.ts`, manifest content-script
  entry
- **Verify:** `make gate`; `make check C=ts-e2e`
- **Effort:** about 2 hours
- **Cost:** no cost, no model calls

## Phase 4: copy clean link, and a popup that shows its work

The context menu "Copy clean link", and a popup with the count of links cleaned on this tab, the
list of what was removed (the proof URL Cleaner's users could not get), and "off on this site",
which adds a DNR allow rule for the host and stops the content script there. The list comes from a
passive `webRequest.onBeforeRedirect` listener, counted only when the redirect equals `cleanUrl`'s
result, and is kept in `storage.session` for the tab (`DV-06`); `getMatchedRules` and
`declarativeNetRequestFeedback` are not used ([SEC-03](audit/security.md)). The copy goes through an
offscreen document with `execCommand("copy")` (`DV-07`). The popup says when the site is not
allowed and offers to grant it (`DV-13`). Sites turned off are kept in `storage.local` (`DV-11`).

- **Tests and eval cases (written first):** unit tests for the per-tab tally and the allow-rule
  builder; a tally test that a redirect disagreeing with `cleanUrl` is not counted; browser tests:
  the menu item copies the clean URL, on a site turned off too; the popup shows the count and the
  removed names after a tracked visit; it names a site without host access; with the site off, a
  tracked URL on it is left alone and on another site is still cleaned
- **Files:** `src/background.ts` (menu, `onBeforeRedirect`, ruleset rewrite on
  `storage.onChanged`), `src/core/tally.ts`, `src/core/settings.ts`, `src/offscreen.html` and
  `src/offscreen.ts` (the clipboard), `src/popup/`, `src/core/dnr-rules.ts` (allow rules), manifest
  permissions `webRequest`, `contextMenus`, `storage`, `offscreen`, `clipboardWrite`
- **Verify:** `make gate`; `make check C=ts-e2e`
- **Effort:** about 3 hours
- **Cost:** no cost, no model calls
- **You act:** the popup's wording and look (creative)

## Phase 5: keep a parameter on a site

Beyond the whole-site switch: keep one named parameter on one site (`t` on youtube.com), from the
popup, stored in `storage.local`, and applied by the rule builder: the global rule excludes the
host, and the host's own rule removes every name but the kept one; `cleanUrl` applies the same
settings ([ARCH-02](audit/architecture.md), `DV-02`, `DV-11`). At most 1,000 hosts carry a rule of
their own. This is the request URL Cleaner's reviewers left unanswered.

- **Tests and eval cases (written first):** unit tests that an exemption keeps exactly that param on
  that host and its subdomains and nowhere else, and that the cap refuses one more; a browser test
  with `t` kept on one host and removed on another, every other name still removed
- **Files:** `src/core/exemptions.ts`, `src/core/dnr-rules.ts`, `src/core/settings.ts`,
  `src/popup/`
- **Verify:** `make gate`; `make check C=ts-e2e`
- **Effort:** about 2 hours
- **Cost:** no cost, no model calls
- **You act:** the exemption control's wording (creative)

## Phase 6: Firefox

The same build for Firefox: a Firefox manifest variant (`background.scripts`,
`browser_specific_settings.gecko.id`, `data_collection_permissions: { required: ["none"] }`,
`strict_min_version` 140, no `offscreen`), the same rule data ([CMP-01](audit/compliance.md),
`DV-08`). The copy runs in the event page. It starts with a one-hour spike that settles the
unverified facts: Firefox's `removeParams` support, whether DNR redirects reach
`webRequest.onBeforeRedirect`, `storage.session`, the event page's clipboard write, and an automated
way to load the extension in Firefox (Playwright's Firefox cannot load extensions; the candidates are
`web-ext` with geckodriver). If the listener does not see DNR redirects, Firefox's popup ships with
its controls and without the list. If no automated route works, Firefox gets `web-ext lint` and the unit corpus in the
gate and a manual check, and that is recorded as a deviation.

- **Tests and eval cases (written first):** a manifest test that the Firefox variant is valid and
  carries `gecko.id` and `data_collection_permissions`;
  `web-ext lint dist-firefox/` in the gate; the strip test run in Firefox if the spike finds a route
- **Files:** `scripts/build.ts` (`--target firefox`), `src/manifest.ts`, `scripts/checks.conf`, CI job
- **Verify:** `make gate`; `npx web-ext lint -s dist-firefox`
- **Effort:** about 3 hours
- **Cost:** no cost, no model calls
- **You act:** decide how Firefox is proved if the spike finds no automated route (decision)
- **You act:** load it in your Firefox once and open a tracked link (on your machine)

## Phase 7: hardening and the two stores

Minimal permissions, each justified with its audit probe (`declarativeNetRequestWithHostAccess`,
`webRequest`, `contextMenus`, `storage`, `offscreen` and `clipboardWrite` in Chrome, host access
`<all_urls>` for redirect rules and the content script; `DV-12`); a privacy policy and store
disclosure saying web browsing activity is handled on the device only, never transmitted, not kept
past the tab ([CMP-03](audit/compliance.md), `DV-09`); listing text; icons; minified, never
obfuscated code in Chrome, an unminified Firefox bundle with a source archive and a deterministic
build ([CMP-02](audit/compliance.md), `DV-10`); the Firefox policies in force on the day of
submission read first (`DV-14`); the no-network invariant test.

- **Tests and eval cases (written first):** a manifest test that the permission list is exactly the
  justified set; the no-network bundle scan; the full corpus and browser suites
- **Files:** `store/` listing text and icons, the privacy policy as a concept under `docs/`,
  `src/manifest.ts`, a zip step in `scripts/build.ts` that also writes the source archive
- **Verify:** `make gate`; `npm run build -- --zip` produces both store packages and the source
  archive, and two builds of the same commit give the same bytes
- **Effort:** about 2 hours
- **Cost:** the Chrome Web Store's one-time developer registration fee (the amount the store shows
  at registration); no model calls
- **You act:** register a Chrome Web Store developer account and pay its fee (paid, account)
- **You act:** register a Firefox Add-ons developer account (account)
- **You act:** approve the listing text and icons (creative)
- **You act:** submit to both stores (deploy)

## Phase 8: no ping, and only the origin as referrer

Added at the owner's request on 2026-11-02, after they asked whether the extension removes
"metadata tracking": a link's `ping` beacon is not sent, and another site learns at most the page's
origin as referrer ([ARCHITECTURE.md](ARCHITECTURE.md), AD-10). The content script does both on the
links it already cleans; no new permission.

- **Tests and eval cases (written first):** `tests/core/link-privacy.test.ts` (which policies are
  capped, which are left); `tests/e2e/link-privacy.spec.ts` (no ping and an origin-only referrer, in
  the header and in `document.referrer`, on a page asking for `unsafe-url`; both left alone on a
  site turned off); a referrer check in `tests/firefox/strip.firefox.ts`
- **Files:** `src/core/link-privacy.ts`, `src/content.ts`, `tests/e2e/extension-fixture.ts`
- **Verify:** `make gate`; CI's `checks` and `firefox` jobs
- **Effort:** about 1 hour
- **Cost:** no cost, no model calls
- **You act:** none

## Phase 9: maintenance setup

At the owner's request on 2026-11-02: a weekly CI run on the default branch, two issue forms (a link
not cleaned, a site broke), a "Report a problem" link in the popup, and
[the maintenance guide](guides/maintenance.md).

- **Tests and eval cases (written first):** `tests/e2e/settings-file.spec.ts` checks the popup's
  report link; `tests/no-network.test.ts` allows exactly that one address, opened by the user
- **Files:** `.github/workflows/ci.yml`, `.github/ISSUE_TEMPLATE/`, `docs/guides/maintenance.md`,
  `src/popup/popup.ts`
- **Verify:** `make gate`; the scheduled CI run on the default branch
- **Effort:** about 1 hour
- **Cost:** no cost, no model calls
- **You act:** none

## Phase 10: your own parameters, and settings as a file

UC-07 and UC-11: names the user adds are removed everywhere (never one that carries function on many
sites, at most 200); the settings export to a file and import back only after the popup shows what
the file holds and the user confirms.

- **Tests and eval cases (written first):** `tests/core/custom-parameters.test.ts`,
  `tests/core/settings-file.test.ts`, `tests/e2e/custom-parameters.spec.ts`,
  `tests/e2e/settings-file.spec.ts`
- **Files:** `src/core/settings.ts`, `src/core/site-rules.ts`, `src/core/settings-file.ts`,
  `src/popup/popup.ts`
- **Verify:** `make gate`
- **Effort:** about 2 hours
- **Cost:** no cost, no model calls
- **You act:** none

## Phase 11: Amazon product links, AMP pages, and the current page's link

UC-08, UC-09 and UC-10: links and copies cut Amazon product links to `/dp/<id>` and skip AMP pages
(AD-11, DV-16); a page menu item and Alt+Shift+C copy the current page's clean link, with a check
on the toolbar button.

- **Tests and eval cases (written first):** `tests/core/rewrite.test.ts`,
  `tests/e2e/rewrite.spec.ts`, the Amazon and shortcut cases of `tests/e2e/copy.spec.ts`, the
  `commands` case of `tests/manifest.test.ts`
- **Files:** `src/rules/rewrites.ts`, `src/core/rewrite.ts`, `src/content.ts`, `src/background.ts`,
  `src/manifest.ts`
- **Verify:** `make gate`
- **Effort:** about 2 hours
- **Cost:** no cost, no model calls
- **You act:** none

## Phase 12: Firefox for Android

UC-12: the Firefox manifest declares Firefox for Android from 142; menus and shortcuts are skipped
where the browser has none (DV-17).

- **Tests and eval cases (written first):** the `gecko_android` case of `tests/manifest.test.ts`;
  `web-ext lint` with no Android warning
- **Files:** `src/manifest.ts`, `src/background.ts`
- **Verify:** `make gate`
- **Effort:** about half an hour
- **Cost:** no cost, no model calls
- **You act:** load it in Firefox for Android once, from a phone (on your machine)

## Phase 13: catch more

At the owner's request on 2026-11-04 ("implement it all"): 15 more tracking names (TikTok, X,
Pinterest, LinkedIn, Marketo, HubSpot, Google linker and Merchant, Omeda, Vero; LinkedIn's `trk`
on linkedin.com only), each with a source and a corpus case; 6 more wrappers (Outlook Safe Links by
host suffix, Slack, Reddit, Steam, DuckDuckGo, Bing with a base64 target).

- **Tests and eval cases (written first):** new rows in `tests/corpus/cases.ts`; wrapper and
  refusal cases in `tests/core/unwrap.test.ts`; the corpus runs in Chromium through `parity.spec.ts`
- **Files:** `src/rules/data.ts`, `src/rules/wrappers.ts`, `src/core/unwrap.ts`
- **Verify:** `make gate`
- **Effort:** about 2 hours
- **Cost:** no cost, no model calls
- **You act:** none

## Phase 14: show it working, and pause

A running total of links cleaned since install, an optional count on the toolbar button (off by
default), pause everywhere, and a settings page with Test a link and every site setting in one
place (AD-12).

- **Tests and eval cases (written first):** `tests/core/preferences.test.ts`,
  `tests/core/explain-link.test.ts`, `tests/e2e/preferences.spec.ts`,
  `tests/e2e/settings-page.spec.ts`
- **Files:** `src/core/preferences.ts`, `src/core/explain-link.ts`, `src/core/rewrite.ts`,
  `src/background.ts`, `src/content.ts`, `src/popup/popup.ts`
- **Verify:** `make gate`
- **Effort:** about 3 hours
- **Cost:** no cost, no model calls
- **You act:** none

## Phase 15: copy selected text with clean links

A selection menu item copies the text with every http(s) link in it cleaned (DV-19).

- **Tests and eval cases (written first):** `tests/core/clean-text.test.ts`, the selection case of
  `tests/e2e/copy.spec.ts`
- **Files:** `src/core/clean-text.ts`, `src/background.ts`
- **Verify:** `make gate`
- **Effort:** about 1 hour
- **Cost:** no cost, no model calls
- **You act:** none

## Phase 16: welcome page and translations

A welcome page on a first install; Spanish, German and French for every word of the interface,
the menus and the manifest (AD-13, DV-18).

- **Tests and eval cases (written first):** `tests/i18n.test.ts`, `tests/e2e/welcome.spec.ts`
  (the welcome page, and the popup in German), the `default_locale` case of
  `tests/manifest.test.ts`
- **Files:** `src/i18n/messages.ts`, `src/i18n/locale-files.ts`, `src/welcome/`,
  `src/popup/popup.ts`, `src/manifest.ts`, `scripts/build.ts`
- **Verify:** `make gate`
- **Effort:** about 3 hours
- **Cost:** no cost, no model calls
- **You act:** have a native speaker read the Spanish, German and French (creative)

## Phase 17: accessibility, store images and Edge

axe on the popup, the settings page and the welcome page in light and dark, in the gate and CI;
store screenshots and the promo tile rendered from the real extension; Microsoft Edge Add-ons as a
third store for the Chrome build ([the maintenance guide](guides/maintenance.md)).

- **Tests and eval cases (written first):** `tests/e2e/accessibility.spec.ts`
- **Files:** `scripts/make-store-images.ts`, `store/`, `docs/guides/maintenance.md`,
  `docs/store/listing.md`, `src/popup/`
- **Verify:** `make gate`; `npm run build && npm run store-images`
- **Effort:** about 2 hours
- **Cost:** no cost, no model calls
- **You act:** approve the store images (creative)
- **You act:** register a Microsoft Partner Center account for Edge Add-ons, if you want Edge (account)

## Phase 18: Paid Link

A small "Paid" mark after each link that earns the writer a commission (Amazon Associates, eBay
Partner Network, Apple, Skimlinks, Sovrn, Impact, CJ, Rakuten, ShareASale, Awin, Partnerize,
Pepperjam, FlexOffers, Geniuslink, LTK, Howl, and any link the page labels `rel="sponsored"`), on
load and on links added later; the popup says how many paid links the page holds and who pays; a
settings switch, on by default. It never removes a commission: Plainlink tells, the writer is still
paid. Not marked: links to the page's own site, image-only links (counted, not marked, since a pill
breaks card layouts), links inside something being edited. The owner's go of 2026-12-19; the
plan is the Claude Doc "Plan: Paid Link in Plainlink".

- **Tests and eval cases (written first):** `tests/core/paid-link.test.ts`,
  `tests/e2e/paid-link.spec.ts` (marks, later links, pause and the switch, the popup, axe),
  `tests/core/preferences.test.ts` (older stored preferences keep their values)
- **Files:** `src/rules/affiliate-programs.ts`, `src/core/paid-link.ts`, `src/paid-link-mark.ts`,
  `src/content.ts`, `src/core/preferences.ts`, `src/popup/`, `src/welcome/welcome.ts`,
  `src/i18n/messages.ts`, `scripts/make-store-images.ts`, `store/demo-review.html`,
  `docs/store/listing.md`
- **Verify:** `make gate`; `npm run build && npm run store-images`
- **Effort:** about 3 hours
- **Cost:** no cost, no model calls
- **You act:** a native speaker's read of the new Spanish, German and French lines (creative)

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
