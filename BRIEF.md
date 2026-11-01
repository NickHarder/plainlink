# Link Cleaner: the brief

The input for `/kickoff` (run it as `/kickoff BRIEF.md`). The brief is the quoted block below; the
rest is a rough plan written on 2026-11-01, before kickoff, for context. It is not approved: kickoff
turns it into `docs/PLAN.md`, `docs/METHOD.md` and `docs/DELIVERABLES.md`, and the owner approves
those.

## The brief

> A Chrome extension (Manifest V3) that removes tracking from links automatically.
> - When I open a link, tracking parameters (utm_*, fbclid, gclid, msclkid, mc_eid, igshid, ...)
>   are gone from the URL before the request leaves the browser.
> - Redirect wrappers (google.com/url?q=, l.facebook.com/l.php?u=, youtube.com/redirect?q=, ...)
>   are skipped: I land on the real destination.
> - Right-click a link: "Copy clean link".
> - A popup shows how many links it cleaned on this tab and lets me turn it off for one site when a
>   site breaks.
> - Nothing leaves my machine: no analytics, no remote rule fetching, no account.
> - Stack: TypeScript, strict. No backend. Tests run offline in seconds.

## What is already there

The project was rendered from ai-kit v0.33.2 with TypeScript only and GitHub CI: the strict starter
(`tsc`, Biome, vitest) checked as `ts-types`, `ts-lint`, `ts-unit`, and `make gate` green. With no
Python layer the kit's eval harness is not offered (`enable_evals` asks only with Python); the
cleaning corpus below lives as vitest table tests instead, which suits a product with no model
calls.

## How it works (the three mechanisms)

| # | Mechanism | Covers | Why this one |
|---|---|---|---|
| 1 | `declarativeNetRequest` dynamic/static rules with `redirect.transform.queryTransform.removeParams`, on `main_frame` and `sub_frame` | Tracking params on every navigation, including typed URLs and links from other apps | Runs in the browser's network stack, before the request; no page code; survives service-worker sleep |
| 2 | A content script that rewrites `<a href>` on the page (and on `mousedown`/`auxclick`, for links built late) | Redirect wrappers whose real URL is URL-encoded in a parameter (DNR cannot decode it); also makes hover/copy show the clean URL | Wrappers need decode + validate, which only code can do |
| 3 | Context menu "Copy clean link" | Sharing a link without trackers | Explicit, works even where auto-clean is off |

One shared pure module, `cleanUrl(url, rules) -> { url, removed[] }`, is the core: the content
script and the context menu call it, and the DNR rule set is generated from the same rule data at
build time, so the three cannot drift.

Wrapper hosts whose destination is only known server-side (t.co, lnkd.in, bit.ly) are out of scope:
unwrapping them means fetching them, which is the tracking.

## Phases (tracer bullet, then vertical slices)

**Phase 0: kickoff and the gates** (~0.5 h)
- `/kickoff BRIEF.md`, then the gate ladder (audit → personas → architecture → key metrics). Keep
  each gate short: this is a small, local, no-backend product.
- **You act:** approve `docs/PLAN.md` (review)

**Phase 1: tracer bullet, `utm_source` stripped end to end** (~2 h)
- Test first: `cleanUrl("https://ex.com/a?utm_source=x&id=7")` returns `https://ex.com/a?id=7`.
- `manifest.json` (MV3), a build (esbuild or Vite) producing `dist/`, one static DNR rule removing
  `utm_source`, generated from the rule data.
- A Playwright test loads the unpacked extension in Chromium, opens a local test server URL with
  `utm_source`, and asserts the server saw the request without it. This is the proof the whole chain
  works, and it runs in CI.
- **You act:** load `dist/` unpacked in your Chrome once and click a real tracked link (manual check)

**Phase 2: the parameter list** (~2 h)
- A rule data file: global params (utm_*, fbclid, gclid, dclid, gbraid, wbraid, msclkid, mc_cid,
  mc_eid, igshid, _hsenc, _hsmi, yclid, oly_*, vero_*, ...) plus per-host params (e.g. Amazon
  `ref_`, `pd_rd_*`; YouTube `si`; Spotify `si`).
- A table-driven corpus of real-shaped URLs: tracked → expected clean, and must-not-touch cases
  (a param named `ref` that is functional, a signed URL, OAuth `state`/`code`, fragments, encoded
  values). This corpus is the product's quality bar.
- **You act:** decide whether to borrow an existing open rule list (e.g. ClearURLs' rules, LGPL-3.0)
  or write our own (license)

**Phase 3: redirect-wrapper unwrapping** (~2 h)
- Content script: for known wrapper hosts, decode the target param, require `http(s):`, clean it,
  rewrite the `href`. Never follow `javascript:` or `data:`.
- Tests: unit tests per wrapper, and a Playwright page with wrapped links.

**Phase 4: copy clean link + popup** (~2 h)
- Context menu item, clipboard write from the service worker via an offscreen document or the
  content script.
- Popup: per-tab count (from `declarativeNetRequest.getMatchedRules` / content-script messages),
  a toggle "off on this site" stored in `chrome.storage.sync`, which adds a DNR allow rule for the
  host.

**Phase 5: hardening and store readiness** (~2 h)
- Permissions minimal and each justified: `declarativeNetRequestWithHostAccess`, `contextMenus`,
  `storage`, host access `<all_urls>` (needed for redirect rules and the content script).
- Privacy policy (no data collected), store listing text, icons. Minified code is allowed in the
  Web Store; obfuscated code is not.
- **You act:** register a Chrome Web Store developer account and pay its one-time fee, if you want
  it published (account, paid)
- **You act:** submit for review (publish)

## Invariants

- No network calls of the extension's own: no telemetry, no remote rules.
- A cleaned URL never changes where the page goes: the must-not-touch corpus is green before every
  push.
- Off-switch per site always works.

## Cut order (first to go)

1. Popup counts (keep the per-site toggle).
2. Per-host parameter rules (keep the global list).
3. Store publishing (unpacked install is enough to use it).

## Risks

- **Sites break** when a param is functional on that site: mitigated by the corpus, per-host rules
  and the per-site toggle.
- **DNR limits**: static rule counts are generous (tens of thousands), and one rule can remove many
  params, so the list fits easily.
- **Chrome Web Store review** looks hard at `<all_urls>`: the permission justifications in Phase 5
  are the answer.

## Budget

No model calls, no cost besides the optional one-time Web Store developer fee.

## Open questions for `/kickoff` (the align step will ask these)

1. Own rule list or ClearURLs' list? Recommendation: own, small and tested; revisit if coverage lacks.
2. Publish to the Web Store, or personal unpacked use? Recommendation: build to be publishable, decide
   after Phase 4.
3. Firefox too? Recommendation: not now; DNR exists there, so it is a later slice, not a rewrite.
4. Bundler: esbuild (small, fast) or Vite with a CRX plugin? Recommendation: esbuild.
