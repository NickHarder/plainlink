---
type: Architecture
title: "Architecture: one dynamic ruleset, one pure core, and a popup that checks its own work"
description: How Plainlink is built from the audit's findings and the users' six use cases, with its trust boundaries, one navigation traced end to end, the verification design, failure behavior per dependency, the deviation register, the traceability matrix and the tracer bullet.
tags: [architecture, gate]
status: stable
generated: { by: claude-code/2.1.318, at: 2026-11-04T16:53:40Z }
sources:
  - id: brief
    resource: ../BRIEF.md
  - id: plan
    resource: PLAN.md
  - id: deliverables
    resource: DELIVERABLES.md
  - id: audit
    resource: AUDIT.md
  - id: users
    resource: USERS.md
  - id: reviews
    resource: research/url-cleaner-reviews.md
  - id: bcd-storage
    resource: https://raw.githubusercontent.com/mdn/browser-compat-data/main/webextensions/api/storage.json
    title: "MDN browser-compat-data, storage.json, read 2026-11-01: storage.session Chrome 102, Firefox 115"
  - id: owner-run
    resource: "The owner's instructions for this gate run, 2026-11-01, as the launching agent passed them: stop only on a true blocker, settle open choices with a defensible default and list each for review; settings in storage.local, reversible; every audit departure from the plan in the deviation register; the tracer bullet stays Phase 1; no product code"
verified:
  - { by: human:nickharder, at: 2026-11-01T20:50:13Z }
  - { by: human:nickharder, at: 2026-11-01T21:10:15Z }
approved_sha256: 891e9eac7d48089cc68d140b29a59011a6f039fd33bebc30721ec1a46994b99e
---

# Architecture: Plainlink

**How to read this draft.** It turns the [audit](AUDIT.md)[^audit] and the [use cases](USERS.md)[^users]
into a design, and changes the [plan](PLAN.md)[^plan] where the audit forces it. The owner asked
that open choices be settled with a defensible default rather than asked about, each listed for
their review[^owner-run]: those are the decisions `AD-01` to `AD-09` below, and every departure
from the brief or the plan is a row of the [deviation register](#deviation-register).

## Summary

Plainlink is three mechanisms over one pure core, as the brief drew it[^brief]: a
`declarativeNetRequest` redirect that strips tracking names in the browser's network stack, a
content script that skips redirect wrappers, and a "Copy clean link" menu item. The core,
`cleanUrl`, and the rule builder are pure TypeScript modules over one bundled rule list, so the
address bar, the popup and the copied link are worked out from the same data.

The audit changed three things about how that is done. First, every redirect rule lives in the
dynamic ruleset, which the background writes from the bundled list at install, at start-up and on
every settings change. A static global rule would undo the per-site kept parameter, because Chrome
matches a redirected URL again against the extension's other rulesets
([ARCH-02](audit/architecture.md)), and one ruleset redirects a request only once
([ARCH-01](audit/architecture.md)). So each scope gets one rule carrying its whole list: the global
rule excludes every host that has its own rule, and a host's rule is the global names plus its own,
minus what the user keeps. This is the largest departure from the plan (`DV-01` to `DV-03`), and the
tracer bullet proves it first.

Second, `cleanUrl` copies DNR's behaviour rather than a URL library's: exact, case-sensitive raw
names, `utm_` written out name by name, a bare `f` turned into `f=`, `;` not a separator
([DQ-01](audit/data-quality.md) to [DQ-03](audit/data-quality.md)). A browser test runs the corpus
through Chromium and requires the server to see exactly what `cleanUrl` returns. That parity is
what lets the popup be believed.

Third, the popup's list comes from a passive `webRequest.onBeforeRedirect` listener, not from
`getMatchedRules`, which Firefox lacks and which needs a history warning in Chrome
([ARCH-03](audit/architecture.md), [SEC-03](audit/security.md)). The background counts a redirect
only when its target equals `cleanUrl` of its source, so the popup never claims a cleaning that did
not happen; a drift shows as a missing entry, which the parity test catches first. The tally lives
in `storage.session`, in memory, for the life of the tab.

Settings (sites turned off, kept parameters) stay in `storage.local`, not `storage.sync`, so the
brief's "nothing leaves my machine" stays literally true ([CMP-05](audit/compliance.md)). That is a
reversible default the owner reviews (`AD-04`).

The tradeoffs, stated. Cleaning now depends on the background having written its rules once after
install: a static rule would act before any code ran. Tests wait for the rule to be present
([PERF-03](audit/performance.md)). Case variants and percent-encoded names are left in place,
because DNR cannot remove them and agreement between the address bar and the popup matters more
than one more name caught. Only top-level and frame navigations are cleaned, not a page's own
requests. Copying goes through an offscreen document in Chrome and the event page in Firefox
([ARCH-05](audit/architecture.md)). Firefox gets its own manifest, with
`data_collection_permissions` declared ([CMP-01](audit/compliance.md)).

What is not known yet: Firefox's behaviour in a running browser. Phase 6 starts with a spike on
`removeParams`, `onBeforeRedirect` after a DNR redirect, `storage.session` and the event-page
clipboard. Real sites are the other unknown: the off switch and kept parameters answer a site that
breaks.

## Locked decisions, restated

The owner locked these at kickoff[^plan]. None is reopened: the audit's evidence supports each.

| Decision | Choice | Evidence today |
|---|---|---|
| Rule list | Our own, small, every entry covered by a corpus case | [DQ-01](audit/data-quality.md): the profile shows the list must be exact names, which an own list can hold to; [DQ-04](audit/data-quality.md): no planned name collides with a functional one |
| Publishing | Chrome Web Store and Firefox Add-ons | [CMP-01](audit/compliance.md) to [CMP-04](audit/compliance.md) name what each store asks; nothing in them blocks publishing |
| Browsers | Chrome and Firefox | [ARCH-03](audit/architecture.md): Firefox has `queryTransform` and `excludedRequestDomains` from 113, so the core mechanism is shared; the gaps are in the popup's and the copy's plumbing |
| Bundler | esbuild | [CMP-02](audit/compliance.md): a deterministic, unminified Firefox bundle is an esbuild setting |
| Out of scope | Server-side shorteners | Unwrapping them is a fetch, which is the tracking[^brief], except where the page itself gives the destination (AD-15); [AP-03](USERS.md#ap-03-someone-who-wants-server-side-shorteners-or-remote-rule-updates) |
| Differentiation | Clean address bar, visible proof, per-site kept parameters | [ARCH-06](audit/architecture.md) shows the clean address bar holds; [ARCH-02](audit/architecture.md) changes how exemptions are built, not whether |

## Components

| Component | File (from the phase that adds it) | Runs as | What it does |
|---|---|---|---|
| Rule data | `src/rules/data.ts`, `src/rules/wrappers.ts` | Bundled data | Exact global names, per-host names, wrapper hosts and their target parameter |
| `cleanUrl` | `src/core/clean-url.ts` | Pure function | `cleanUrl(url, ruleData, settings) → { url, removed }`, byte-compatible with DNR |
| Rule builder | `src/core/dnr-rules.ts` | Pure function | Rule data and settings → the whole dynamic ruleset |
| Unwrapper | `src/core/unwrap.ts` | Pure function | A wrapper URL → its `http:`/`https:` target, or nothing |
| Settings | `src/core/settings.ts` | Pure function | Reads and validates the stored settings; caps their size |
| Tally | `src/core/tally.ts` | Pure function | Adds a cleaning to a tab's record; trims it |
| Background | `src/background.ts` | Service worker (Chrome), event page (Firefox) | Writes the ruleset; listens to `onBeforeRedirect`; the menu; the clipboard |
| Offscreen document | `src/offscreen.html`, `src/offscreen.ts` | Chrome only | `execCommand("copy")` |
| Content script | `src/content.ts` | Isolated world, every page | Rewrites wrapper `href`s; puts Paid Link's marks after commission links (Phase 18), never changing them |
| Scanner guard | `src/scanner-guard.ts` | Isolated world, link scanners only | Holds back a pasted link that works like a password, and asks (AD-17) |
| Popup | `src/popup/` | Extension page | The count, the list, the site's access, the off switch, kept parameters |
| Manifest | `src/manifest.ts` | Build time | The Chrome manifest |
| Build | `scripts/build.ts` | Build time | esbuild → `dist/`; `scripts/package.ts` → the Chrome Web Store zip |

## Decisions

### AD-01: Every redirect rule is a dynamic rule the background writes from the bundled data

**Claim:** the extension ships no static ruleset; the background replaces the whole dynamic ruleset
from `src/rules/data.ts` and the settings at `runtime.onInstalled`, at `runtime.onStartup` and on
`storage.onChanged`, in one `updateDynamicRules` call.
**Evidence:** `p05-chain.mjs` case D: a dynamic rule keeping `t` over a static rule removing it
ended at `/a?id=1`; case F, both dynamic with `excludedRequestDomains`, kept `t` on `localhost` and
removed it on `127.0.0.1` ([ARCH-02](audit/architecture.md)).
**Alternative considered:** a static global ruleset, with a dynamic `allow` rule for an exempted host
and a dynamic redirect for that host above it, so the static rule never sees the host.
**Why rejected:** it was never probed, it needs two rules per exemption against one, and it relies on
the order of allow and redirect across rulesets, which is the very behaviour that broke case D.
**How to reverse:** add a `declarative_net_request.rule_resources` entry in `src/manifest.ts` fed by
the global rule of `src/core/dnr-rules.ts`, and drop that rule from the dynamic set.

### AD-02: One rule per scope, carrying its whole list, with priority by specificity

**Claim:** the builder writes one global redirect rule (priority 1) whose `excludedRequestDomains`
lists every host that has a rule of its own; one redirect rule per such host (priority 1 plus the
host's number of labels) removing the global names plus the host's own, minus the names the user
keeps there; and one `allow` rule listing every site turned off (priority 1000), all for
`main_frame` and `sub_frame`. The core reads the names per host from the same function
(`src/core/site-rules.ts`), so the rules and `cleanUrl` cannot disagree. The content script
honours a site turned off for a wrapped link's destination too: it skips the wrapper and leaves the
destination's parameters, as the allow rule would.
**Evidence:** [ARCH-01](audit/architecture.md) (`p05` cases A, A2: a second rule in the same ruleset
never applies); `p04` "site off": a priority-10 dynamic `allow` left `localhost` untouched.
`requestDomains` and `excludedRequestDomains` match subdomains, so the more specific host must win
on priority.
**Alternative considered:** one rule per tracking name, combined by the browser.
**Why rejected:** the browser applies one redirect per ruleset, so a URL with two names keeps one
(`p05` case A).
**How to reverse:** the priority constants and the rule shapes are in `src/core/dnr-rules.ts`;
`tests/rules.test.ts` pins them.

### AD-03: `cleanUrl` copies DNR byte for byte, and a browser test holds it to that

**Claim:** `cleanUrl` splits the query on `&` only, compares each raw, undecoded name
case-sensitively against the list, and, when it removes anything, writes a bare `f` as `f=`; when it
removes nothing it returns the input unchanged. The fragment is kept.
**Evidence:** [DQ-02](audit/data-quality.md) (`UTM_SOURCE` and `utm%5Fsource` reach the server),
[DQ-03](audit/data-quality.md) (`f` → `f=`; `fbclid=abc;k=v` goes whole), `p02-semantics.mjs`
(`#frag` kept).
**Alternative considered:** `URL.searchParams.delete`, the obvious implementation.
**Why rejected:** it decodes `utm%5Fsource` and removes it where DNR does not, so the popup and the
copied link would disagree with the address bar, the failure P-01 must never be shown.
**How to reverse:** `src/core/clean-url.ts` is the one place; the corpus says which behaviour holds.

### AD-04: Settings live in `storage.local` (reversible; `storage.sync` the alternative)

**Claim:** the sites turned off and the parameters kept per site are stored in `storage.local`
only.
**Evidence:** [CMP-05](audit/compliance.md): with sync on, `storage.sync` data "syncs with every
Chrome browser that the user is logged into", and Firefox's goes through the Mozilla account; the
brief says "Nothing leaves my machine"[^brief]; the owner's instruction for this run set this
default[^owner-run].
**Alternative considered:** `storage.sync`, as the plan's Phase 5 wrote, so a user's settings follow
them to their other machines.
**Why rejected:** it carries browsing information (the sites a user exempts) off the machine through
the vendor, which the brief's words exclude, and its 8,192-byte item quota and 120 writes a minute
([PERF-02](audit/performance.md)) are limits `storage.local` does not have.
**How to reverse:** one constant, the storage area in `src/core/settings.ts`, plus the privacy
policy's sentence on sync (Phase 7) and the store disclosure ([CMP-03](audit/compliance.md)).

### AD-05: The popup's list comes from `webRequest.onBeforeRedirect`, counted only when it agrees with `cleanUrl`

**Claim:** a non-blocking `webRequest.onBeforeRedirect` listener for `main_frame` and `sub_frame`
records a cleaning on `details.tabId` only when `details.redirectUrl` equals `cleanUrl(details.url)`
and the removed list is not empty; the record is `{ host, removed, at }` in `storage.session`. Since
2026-12-22 it also counts the address a server redirected to, cleaned as the core cleans it: Chrome
removes those trackers too but reports only the server's redirect. It counts one only on a site
Plainlink may run on that is not turned off, paused or framed in a site turned off.
**Evidence:** `p09-observe.mjs` logged
`{"from":"/a?utm_source=x&fbclid=y&id=1","to":"/a?id=1","statusCode":307}`
([ARCH-03](audit/architecture.md)); `webRequest` carries no warning of its own in Chrome; Firefox has
`onBeforeRedirect` from 46 and `storage.session` from 115[^bcd-storage].
**Alternative considered:** `declarativeNetRequest.getMatchedRules`, which names the rule that matched.
**Why rejected:** Firefox lacks it, and Chrome requires `declarativeNetRequestFeedback`, which warns
"Read your browsing history" and is meant for unpacked builds ([SEC-03](audit/security.md)).
**How to reverse:** the listener is one function in `src/background.ts`; the tally's shape is in
`src/core/tally.ts`.

### AD-06: "Copy clean link" copies through an offscreen document in Chrome and the event page in Firefox

**Claim:** the menu item, offered only on `http:` and `https:` links (`targetUrlPatterns`), unwraps
and cleans the link with the core and copies it with `document.execCommand("copy")`: in an offscreen
document with reason `CLIPBOARD` in Chrome, in the event page in Firefox. It ignores the site's off
switch, as an explicit action.
**Evidence:** [ARCH-05](audit/architecture.md): `navigator.clipboard.writeText` failed with
"Document is not focused"; `execCommand` returned `true` and a page read the copied URL back.
**Alternative considered:** copy from the content script in the page.
**Why rejected:** the content script does not run on pages where extensions are barred and runs
inside the page's origin; the offscreen route works on every tab and keeps the clipboard write in the
extension's own origin.
**How to reverse:** the copy is one function behind a browser check in `src/background.ts`.

### AD-07: Only navigations are cleaned, `main_frame` and `sub_frame`

**Claim:** the rules' `resourceTypes` are `main_frame` and `sub_frame`; a page's own `fetch`, script
or image requests are left alone.
**Evidence:** the brief: "When I open a link"[^brief]; [ARCH-06](audit/architecture.md) shows both
types cleaned.
**Alternative considered:** every resource type, to catch tracking pixels too.
**Why rejected:** it changes requests a page's own code depends on, where the must-not-touch corpus
cannot follow, and it is a content blocker's job, not the brief's.
**How to reverse:** the `resourceTypes` constant in `src/core/dnr-rules.ts`.

### AD-08: The popup says when the site is not allowed, and offers to grant it

**Claim:** on opening, the popup calls `permissions.contains({ origins: [<tab origin>] })`; when it
is false it shows that cleaning cannot run on this site, with a button that calls
`permissions.request`, instead of a count of zero.
**Evidence:** [ARCH-07](audit/architecture.md) case c5: with host access withheld, a tracked visit
reached the server unchanged with no error anywhere; P-02 marks this edge ([USERS.md](USERS.md)).
**Alternative considered:** say nothing and rely on the browser's own site-access menu.
**Why rejected:** that is URL Cleaner's "doesn't work" again[^reviews], for the persona least likely
to look there.
**How to reverse:** one block of `src/popup/`.

### AD-09: The background validates the settings and caps them before it writes a rule

**Claim:** `src/core/settings.ts` keeps only valid host names and exact parameter names, and at
most 1,000 hosts with a rule of their own; the exemption control refuses one more past the cap.
**Evidence:** [PERF-02](audit/performance.md): redirect rules share a cap of 5,000 dynamic "unsafe"
rules; 1,000 hosts plus the per-host list stays far under it.
**Alternative considered:** no cap, and let `updateDynamicRules` fail at the browser's limit.
**Why rejected:** a failed update keeps the old ruleset, so the newest setting would be shown as
set and not honoured, the failure P-03 must never be shown.
**How to reverse:** the cap constant in `src/core/settings.ts`.

### AD-10: Pings are dropped and the referrer capped on each link, by the content script

**Claim:** the content script, on the links it already touches, removes the `ping` attribute and
sets `referrerPolicy` to `strict-origin-when-cross-origin` where the link asks for a policy that
leaks the full address (`unsafe-url`, `no-referrer-when-downgrade`), and trims a page's own
`<meta name="referrer">` that does. A redirect rule does the same for a page whose response header
asks for one. A policy at least as strict, or none, is left alone: since 2026-12-22, because setting
one on every link loosened pages that had chosen a stricter one. Another site then learns at most the page's origin, in the `Referer` header and
in `document.referrer`, even where the page asks for `unsafe-url`; the same site keeps its full
referrer. A site turned off is left as it is. Added at the owner's request on 2026-11-02.
**Evidence:** `tests/e2e/link-privacy.spec.ts`: on a page with `<meta name="referrer"
content="unsafe-url">` and a pinging link, Chromium sends the ping and the full address
(`?secret=account-42`) with the extension stepped aside, and neither with it; CI's Firefox run checks
the referrer.
**Alternative considered:** `declarativeNetRequest` rules: `block` on the `ping` resource type, and
`modifyHeaders` on `Referer`.
**Why rejected:** a rule can only remove the header or set a fixed value, not trim it to the origin;
it leaves the full address in `document.referrer`, where the destination's own scripts read it; and
the `ping` type also covers `navigator.sendBeacon`, a content blocker's job, not this extension's
(AD-07).
**How to reverse:** `cleanLinkElement` in `src/content.ts` and `src/core/link-privacy.ts`.

### AD-11: Amazon product links and AMP pages are rewritten in links and copies, never in the address bar

**Claim:** one function, `rewriteLink` (`src/core/rewrite.ts`), takes a link through a redirect
wrapper, then an AMP page (`google.com/amp/s/` and `*.cdn.ampproject.org/[cv]/s/`, the https
forms only) to the publisher, then cuts an Amazon product path on the main storefronts to `/dp/<id>`, keeping its
query minus tracking names and its fragment, then cleans. The content script puts the result in a link's place and
"Copy clean link" copies it; the address bar keeps the browser's parameter rules only. Added at
the owner's request on 2026-11-02 (UC-08, UC-09).
**Evidence:** `tests/core/rewrite.test.ts` (forms rewritten, forms refused: an empty AMP path, a
`javascript:` target, an AMP image, a search page, a lower-case id); `tests/e2e/rewrite.spec.ts`
and `tests/e2e/copy.spec.ts` in Chromium.
**Alternative considered:** `declarativeNetRequest` `regexSubstitution` rules, which would also
rewrite the address bar.
**Why rejected:** a regular expression over a whole URL in the network stack can send a navigation
somewhere the user did not ask for when it misreads a path; a link the user can hover over, or a
copy they paste, shows the change first. `th` and `psc` stay: they choose a product variant.
**How to reverse:** `src/rules/rewrites.ts` holds the hosts and patterns.

### AD-12: Preferences are kept apart from the site settings; pausing writes no rule

**Claim:** pause everywhere, the count on the button and Paid Link's marks live under their own key in
`storage.local` (`src/core/preferences.ts`), parsed by their own schema. While paused the
background writes an empty dynamic ruleset and the content script touches nothing, so nothing is
cleaned anywhere and nothing needs undoing; Paid Link's marks are taken off open pages. A stored
value from before Paid Link, without `marksPaidLinks`, keeps its other values and has the marks on. The running total is one number beside them, counted
only for cleanings the core agrees with (AD-05). The count on the button is set again when a page
finishes loading, since the browser resets a tab's button text when a navigation commits.
**Evidence:** `tests/e2e/preferences.spec.ts`; the button spec failed 2 runs in 8 before the
reload refresh and passed 15 in 15 after.
**Alternative considered:** pausing as a site-off allow rule for every site.
**Why rejected:** an allow rule still leaves the content script running and the rules to undo
one by one; no rule at all is the plainer state, and resuming rebuilds it from the settings.
**How to reverse:** `buildDynamicRules`' `preferences` argument.

### AD-13: The interface's words come from one typed file of translations

**Claim:** `src/i18n/messages.ts` holds every message in English with a note for translators, and
Spanish, German and French; a language missing a message does not compile, and a test checks each
keeps the same `$n` substitutions. The build writes `_locales/` for both browsers with each `$n`
as a named placeholder. The interface reads `chrome.i18n`, falling back to English outside the
extension. Added at the owner's request on 2026-11-04.
**Evidence:** `tests/i18n.test.ts`; `tests/e2e/welcome.spec.ts` shows the popup in German.
**Alternative considered:** hand-written `_locales/*/messages.json` files.
**Why rejected:** nothing would catch a message missing from one language, or a translation that
drops a `$1`, before a user saw it.
**How to reverse:** the build's `_locales` step and `translate()`.

### AD-14: A site that will not load without its tracker is let through, in that tab only

**Claim:** when one page is cleaned four times within ten seconds in one tab, the site is putting its
tracker back each time, by a redirect or a script. The background then adds one `allow` rule to the
session rules, for that host and that tab, opens the page again with its tracker, and the popup says
so (`src/core/insistence.ts`). The rule goes when the tab closes or the browser does; at most 50 are
held.
**Evidence:** `tests/core/insistence.test.ts` and `tests/e2e/popup-details.spec.ts`, by a redirect and
by a script. Before this, Chrome gave up on the redirect, and a script's loop never ended: 2,181
requests in 30 seconds.
**Alternative considered:** keeping the parameter on that site for good, as "Keep here" does.
**Why rejected:** any site could then have a tracker such as `fbclid` kept on every later visit, only
by looping once. For one tab it gets back only what it sent itself.
**Limit:** a site that changes its path on every turn is not seen to come back; the popup then still
asks the user to turn Plainlink off there (`isCircling`).
**How to reverse:** remove `noticeInsistence` from `src/background.ts`.

### AD-15: On X, a `t.co` link goes to the address its own text gives

**Claim:** X writes a link's destination in the link's text, part of it hidden. On X's own pages, and
nowhere else, the content script points a `t.co` link there and cleans it
(`src/core/shown-destination.ts`). Nothing is asked of `t.co`, so AP-03 holds.
**Evidence:** `tests/core/shown-destination.test.ts`, `tests/e2e/unwrap.spec.ts`, on a page laid out as
X's; the layout is from published user scripts that read it the same way, not from a signed-in X page.
**Limit:** text that is not surely one whole address leaves the link as it is, and `t.co` still
works. Every other short link stays hidden until it is opened; "Test a link" says so.
**How to reverse:** remove `skipShortAddressOfX` from `src/content.ts`.

### AD-16: The page's address in trackers' reports is cut to the site by a rule

**Claim:** trackers get round a referrer policy: their script reads the page's address and sends it
itself. For Google Analytics, Google Ads, Meta's pixel, Microsoft Advertising and Yandex Metrica, one
dynamic `redirect` rule per kind of report cuts the address, and the one of the page before it, down to
the site (`src/rules/address-collectors.ts`, `src/core/page-address.ts`). The report still goes out, so
nothing on the page breaks. The popup names the trackers. A site turned off is left as it is.
**Evidence:** the leak was found on 77.20% of about 27,000 sites (Zagi, Moti and Acar, PoPETs 2025).
On 2026-12-22 those companies' own scripts were run in Chromium against a local server: with Plainlink
none of their reports held more than the site. `tests/e2e/page-address.spec.ts` sends one by each
route: a beacon, a `fetch`, an image, a script and an `XMLHttpRequest`, bodies kept.
**Alternative considered:** blocking the reports, or changing them from inside the page.
**Why rejected:** blocking is a content blocker's job (AD-07) and can break a page that waits for the
answer; code inside the page could be seen and undone by it.
**Limit:** a rule cannot change a request's body. LinkedIn's and X's scripts send the address there a
second time, so they are left out and nothing is claimed about them; so is TikTok's, which sends it
only there. Google's requests for the advertisements themselves, and what a tracker's own frame sends,
still hold the address, so every text names the products, never the companies. The page's title is still sent.
**How to reverse:** remove `buildReportTrimRules` from `src/core/dnr-rules.ts`.

### AD-17: On public link scanners, a link that works like a password is held back and asked about

**Claim:** a content script of its own runs only on the seven scanners in `src/rules/link-scanners.ts`.
It sees a paste or a drop before the page does; when the text holds a link with a reset token, a
sign-in code or a sharing key (`src/core/secret-link.ts`), it asks whether to put in only the site's
address, the whole link, or nothing. It shows the part's name, never its value.
Only the user's own press answers the question; a press made by the page's script does nothing.
**Evidence:** LeakyLinks (IEEE S&P 2026) found 4,417 pages with personal information through public
scans; The Silent Spill (arXiv 2602.21826, a preprint) found 26 live password-reset links.
`tests/core/secret-link.test.ts`, `tests/e2e/scanner-guard.spec.ts`.
**Alternative considered:** warning each time such a link is copied; setting the scan to private.
**Why rejected:** copying one's own link is ordinary, and a warning there would soon be ignored; each
scanner's form is its own and changes, while a paste is the same everywhere.
**Limit:** a link typed by hand, or sent to a scanner by another program, is not seen. The scanners'
real pages refused the test machine, so the browser tests use made-up pages at their addresses.
**How to reverse:** remove the entry from `src/manifest.ts`.

## Trust boundaries

| Id | Boundary | What crosses it | Who enforces it, and how |
|---|---|---|---|
| TB-01 | A web page ↔ the content script | The page's DOM, read; `href`s, written | The browser, by the isolated world. The content script's code: it reads only `a[href]` on wrapper hosts, writes only an `http:`/`https:` target ([SEC-01](audit/security.md)), and listens to no `window` message ([AP-01](USERS.md#ap-01-a-web-page-that-crafts-links-to-abuse-the-unwrapper)) |
| TB-02 | The content script ↔ the background | None: the content script sends no message; it reads the settings from `storage.local` and writes only links' `href` in the page. An unwrapped link is therefore not counted in the popup's tally unless the browser's own redirect cleans its destination. There is no `externally_connectable`, so no page or other extension can message the background; the offscreen document answers only `sender.id === runtime.id` |
| TB-03 | The extension ↔ the browser's network stack | Declared rules, never code | The browser runs the rules; it acts only where the extension holds host access, which the user controls ([SEC-02](audit/security.md), [ARCH-07](audit/architecture.md)) |
| TB-04 | The user ↔ the settings | Sites off, kept names | Only the popup writes settings, from the user's click; no page can reach `storage` ([AP-02](USERS.md#ap-02-a-site-that-wants-its-tracking-to-survive-or-to-exempt-itself)); the background validates them on read (`AD-09`) |
| TB-05 | The machine ↔ everything outside it | Nothing | The code makes no request: the no-network bundle scan fails the gate on `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon` or a remote URL outside the rule data; MV3's default policy forbids remote code; settings stay in `storage.local` (`AD-04`) |

Private windows are outside the extension's code: both browsers keep an extension out of them until
the user allows it, which the USERS draft left as an assumption. The design needs nothing either way;
Phase 4's manual check confirms it in Chrome and Phase 6 in Firefox.

## Data flow

### The data

| Id | Data | Where it lives | Lifetime | Written by |
|---|---|---|---|---|
| DA-01 | The rule data: exact global names, per-host names, wrapper hosts | The bundle | A release | The build |
| DA-02 | The settings: sites off, names kept per site | `storage.local` | Until the user changes them | The popup |
| DA-03 | The dynamic ruleset | The browser's DNR store | Until the background replaces it | The background, from DA-01 and DA-02 |
| DA-04 | The tally: per tab, a count and the last 20 cleanings | `storage.session` (memory) | Until the tab closes or the browser quits | The background |
| DA-06 | The trackers whose reports were trimmed, per tab | `storage.session` (memory) | Until the tab closes or the browser quits | The background |
| DA-05 | A page's links | The page | The page | The page; the content script rewrites wrappers |

### One navigation, end to end

A user clicks a newsletter link to `https://shop.example/p?id=7&utm_source=news&fbclid=x`, then opens
the popup (UC-01, UC-03).

1. **The page** (untrusted) starts a top-level navigation. The content script is not involved: the
   link is not a wrapper.
2. **The browser's DNR engine** reads the dynamic ruleset (DA-03): no `allow` rule for
   `shop.example`, no host rule, so the global rule matches and its `removeParams` produces
   `https://shop.example/p?id=7`, as an internal 307, before any byte reaches the network.
3. **The background**, woken if asleep, receives `webRequest.onBeforeRedirect` with both URLs. It
   runs `cleanUrl` on the original with DA-01 and DA-02; the result equals the redirect target, so it
   appends `{ host: "shop.example", removed: ["utm_source", "fbclid"] }` to the tab's tally (DA-04).
4. **The network** receives the clean request; the server never sees either name.
5. **The address bar** shows `https://shop.example/p?id=7`.
6. **The popup** opens: `tabs.query` gives the active tab's id and URL (host access covers the URL),
   `permissions.contains` confirms access, and one `storage.session` read gives the count and the
   list. It shows "2 removed on this tab: utm_source, fbclid", the off switch and, for each removed
   name, "keep on this site".
7. **If the user keeps a name**, the popup writes DA-02; `storage.onChanged` wakes the background,
   which validates the settings and replaces DA-03 in one call; the next navigation follows the new
   rule.

```mermaid
flowchart LR
  subgraph WEB["Web: untrusted"]
    page["Page with a tracked link (UC-01)"]
    server["Site's server"]
  end
  subgraph ISO["Isolated world: content script"]
    content["Unwrapper (UC-02, SEC-01)"]
  end
  subgraph NET["Browser network stack: enforced by the browser"]
    dnr["DNR engine, dynamic ruleset (ARCH-02)"]
  end
  subgraph EXT["Extension origin: trusted"]
    bg["Background: rule writer, onBeforeRedirect (ARCH-03)"]
    core["cleanUrl and rule builder (DQ-03)"]
    popup["Popup: count, list, site access (UC-03, ARCH-07)"]
    local[("storage.local: settings (CMP-05)")]
    session[("storage.session: tally")]
  end
  user(["User"])
  page -- "navigation" --> dnr
  content -. "rewrites wrapper href" .-> page
  dnr -- "clean request" --> server
  dnr -- "307 seen by listener" --> bg
  bg --> core
  bg -- "tally" --> session
  local -- "settings" --> bg
  bg -- "updateDynamicRules" --> dnr
  user --> popup
  popup -- "reads" --> session
  popup -- "off, keep (UC-04, UC-05)" --> local
```

## Verification design

The corpus plays the eval suite's part ([METHOD.md](METHOD.md)). Each category below is a vitest
table or a Playwright spec, and every slice adds its cases before its code.

| Id | Category | Where | What it holds | Blocks |
|---|---|---|---|---|
| EC-01 | Tracked corpus | `tests/corpus/tracked.test.ts` | Real-shaped tracked URL → the expected clean URL and removed names; one case per entry of DA-01 | Every push |
| EC-02 | Must-not-touch corpus | `tests/corpus/must-not-touch.test.ts` | URLs left byte for byte: GitHub `ref`, OAuth `code`/`state`, `s`, `t`, a signed URL, an encoded `next=`, fragments, `UTM_SOURCE`, `utm%5Fsource` ([DQ-04](audit/data-quality.md)); a test that no functional name is in the global list | Every push |
| EC-03 | DNR parity | `tests/e2e/parity.spec.ts` | Every EC-01 and EC-02 URL through Chromium against the local server: the server sees exactly `cleanUrl(url).url` | Every push (CI) |
| EC-04 | Address bar | `tests/e2e/strip.spec.ts` | After a typed URL, a link click and in an iframe, the page URL is clean ([ARCH-06](audit/architecture.md)) | Every push (CI) |
| EC-05 | Rule builder | `tests/rules.test.ts` | One rule per scope, whole lists, exclusions, priorities, no `*` in a name, the cap | Every push |
| EC-06 | Unwrap and its refusals | `tests/core/unwrap.test.ts`, `tests/e2e/unwrap.spec.ts` | One case per wrapper; `javascript:`, `data:`, mixed case, leading space, double encoding refused ([SEC-01](audit/security.md)) | Every push |
| EC-07 | Tally and popup | `tests/core/tally.test.ts`, `tests/e2e/popup.spec.ts` | Count and names after a tracked visit; nothing counted when the redirect disagrees with `cleanUrl`; the no-access notice | Every push (CI) |
| EC-08 | Site off | `tests/rules.test.ts` cases, `tests/e2e/site-switch.spec.ts` | Off on one host: untouched there, cleaned on another | Every push (CI) |
| EC-09 | Kept parameter | `tests/core/exemptions.test.ts`, `tests/e2e/exemptions.spec.ts` | `t` kept on one host and its subdomains, removed on another, every other name still removed | Every push (CI) |
| EC-10 | Copy clean link | `tests/e2e/copy.spec.ts` | The menu handler's copy, read back from the clipboard; on a site turned off too | Every push (CI) |
| EC-11 | Permissions and no network | `tests/manifest.test.ts`, `tests/no-network.test.ts` | Each manifest's permission list is exactly the justified set; Firefox's has `gecko.id` and `data_collection_permissions` ([CMP-01](audit/compliance.md)); the bundle has no network call | Every push |

The e2e specs wait for the ready signal before they navigate: they read the dynamic ruleset through
the service worker until it holds the global rule ([PERF-03](audit/performance.md)).

**Known blind spots.**

- **Firefox in a running browser.** Nothing here runs Firefox. Phase 6's spike either finds an
  automated route or Firefox gets `web-ext lint`, EC-01, EC-02, EC-05, EC-11 and a manual check
  (`DV-08`).
- **Chrome versions.** The e2e runs Playwright's pinned Chromium; a user's Chrome may differ in DNR
  details. EC-03 shows the drift the day the pin moves (`make pins`).
- **Real sites.** The local server is not a site that breaks on a removed name; only use shows that,
  and the off switch and kept names answer it.
- **The native context menu.** EC-10 calls the menu's handler; it does not click the browser's menu.
- **The first navigation after a cold start.** If the worker has not registered its listener, the
  cleaning still happens and the tally misses it. The popup says "so far on this tab", not "nothing
  to remove".
- **A server redirect that happens to equal `cleanUrl`'s result** would be counted. Rare, and it
  overstates by one entry what was indeed removed from the URL.
- **Store builds.** Review and install from a store are seen only after Phase 7's submission.

## Failure behavior per dependency

| Dependency | Down | Slow | Wrong |
|---|---|---|---|
| DNR engine | Navigations go through uncleaned; the popup's list stays empty and says "so far" | It runs inside the browser before the network: about 8 ms locally ([PERF-01](audit/performance.md)); nothing to wait on | A name stays or goes against `cleanUrl`: the redirect is not counted, so the popup shows less, never more; EC-03 catches it in CI |
| Host access, withheld by the user | Nothing is cleaned on that site; the popup says so and offers to grant it (`AD-08`) | n/a | n/a |
| Background (worker or event page) | Cleaning goes on with the rules already written; the tally misses cleanings until it wakes; the menu copy fails and the popup says the background is not answering | Waking takes the browser's time; the tally entry lands late, the popup reads what is there | A rule write fails: `updateDynamicRules` is atomic, so the old ruleset stays; the background stores the error in `storage.session` and the popup shows "your last change could not be applied" |
| `storage.local` | Settings cannot be read: the background writes the rules with no settings (clean everywhere) and the popup says settings could not be read | Writes are local and small; the popup waits on its write before it reloads the tab | Invalid settings are dropped by validation (`AD-09`); what is dropped is shown as not set |
| `storage.session` | No tally: the popup shows the site's access and controls, without the list | n/a | A count that disagrees with the address bar cannot arise from the tally alone: entries are written only after the `cleanUrl` check |
| `webRequest.onBeforeRedirect` | No list; cleaning is unaffected and the popup still shows the site's access and controls. In Firefox, if the spike finds DNR redirects do not reach it, Firefox's popup ships that way (`DV-06`) | n/a | See DNR "wrong" |
| Offscreen document (Chrome) / event page DOM (Firefox) | "Copy clean link" fails; the menu click shows a notice in the popup's next open and nothing is copied, rather than a dirty link | Created on first use; the copy lands before the user switches app | n/a: the copied text is the core's output, covered by EC-01 |
| Content script | Not injected (barred pages, the store): wrappers are not skipped; DNR still cleans the destination's parameters after the wrapper redirects | Runs at `document_idle`; a link clicked before that is caught by the `mousedown` handler | A wrapper changes its format: the link is left as it is, never rewritten to a guess |
| Rule data | n/a: bundled | n/a | A tracking name missing is a miss the user can see in the address bar; a functional name added is blocked by EC-02's guard test |

## Speed against completeness

**The latency budget.**

- **Navigation:** at most one cleaning redirect per navigation, inside the browser, with no
  extension code on the path. All rules are in one ruleset, so the result is not matched by a second
  one of ours ([ARCH-01](audit/architecture.md)). Measured: about 8 ms added on a local server
  ([PERF-01](audit/performance.md)). Budget: the median added time in `p06-wrapper-click-perf.mjs`
  stays under 20 ms, checked by hand when the rule shape changes; no timing test in the gate, as the
  audit advised.
- **Popup:** one `storage.session` read, one `permissions.contains`, no `cleanUrl` at open; it must
  show its list in the same frame it opens, with no spinner.
- **Content script:** one `querySelectorAll` over the wrapper hosts' links at `document_idle`, and one
  capturing `mousedown`/`auxclick` listener for links built later.
- **Copy:** one `cleanUrl` and one clipboard write, before the user can switch to another app.

**What is dropped to meet it.**

| Dropped | Why |
|---|---|
| Case variants and percent-encoded names | DNR cannot remove them; matching them in `cleanUrl` alone would break agreement with the address bar ([DQ-02](audit/data-quality.md)) |
| Regex rules | DNR cannot decode a wrapper target ([ARCH-04](audit/architecture.md)), and they add no name DNR cannot already remove |
| A `MutationObserver` over the page | The `mousedown` handler catches late links at the moment they matter, at no cost per DOM change |
| Cleaning a page's own requests | Out of the brief, and the corpus cannot follow them (`AD-07`) |
| A tally of every cleaning ever | The last 20 per tab; the count stays exact |
| A tally entry for a redirect that disagrees with `cleanUrl` | Silence over a wrong claim (`AD-05`) |

## Deviation register

Where this design departs from the brief[^brief] or the plan[^plan]. `PLAN.md` and `DELIVERABLES.md`[^deliverables]
were changed in this gate's commit wherever a phase's files or proof moved.

| Id | The brief said | Reality (evidence) | Substitute |
|---|---|---|---|
| DV-01 | Plan, Phase 1: one static DNR rule, "generated from the same rule data at build" into `dist/rules.json` | A dynamic rule over a static one is undone: `p05-chain.mjs` case D ended at `/a?id=1` ([ARCH-02](audit/architecture.md)) | Every redirect rule in the dynamic ruleset, written by the background from the bundled data at install, start-up and settings change (`AD-01`); Phase 1 adds `src/core/dnr-rules.ts` and the ready signal and drops `dist/rules.json` |
| DV-02 | Plan, Phase 5: the exemption is "a higher-priority dynamic DNR rule" over the global rule | Same probe, case D; case F holds with `excludedRequestDomains` ([ARCH-02](audit/architecture.md)) | The global rule excludes the host; the host's own rule removes the global names minus the kept ones (`AD-02`) |
| DV-03 | Plan, Phase 2: per-host parameters as rules beside the global list | One ruleset redirects once; a winning host rule replaces the global one (`p05` cases A, A2, [ARCH-01](audit/architecture.md)) | Each host rule carries the global names plus its own (`AD-02`) |
| DV-04 | Brief and Plan, Phase 2: `utm_*`, `oly_*`, `vero_*`, `pd_rd_*` | `removeParams` takes exact names; with the list as written 6 of 7 tracked URLs stay wrong ([DQ-01](audit/data-quality.md)) | The 9 `utm_` names Google documents, written out; the other three families out until each name has a source and a corpus case; EC-05 fails on a `*` |
| DV-05 | Brief: `cleanUrl` shared by the copy, the content script and the rules, so "the three cannot drift"; the plan's example implies an ordinary URL parse | DNR keeps `UTM_SOURCE` and `utm%5Fsource`, turns `?f` into `?f=` when it removes something, and drops a `;` pair whole ([DQ-02](audit/data-quality.md), [DQ-03](audit/data-quality.md)) | `cleanUrl` mirrors DNR (`AD-03`); EC-03 holds the two to the same bytes in Chromium |
| DV-06 | Brief, and Plan, Phase 4: the count from `getMatchedRules` or content-script messages | Firefox has no `getMatchedRules`; in Chrome it needs `declarativeNetRequestFeedback`, a history warning ([ARCH-03](audit/architecture.md), [SEC-03](audit/security.md)) | A passive `webRequest.onBeforeRedirect` listener checked against `cleanUrl`, the tally in `storage.session` (`AD-05`); `webRequest` joins the permissions; if Phase 6 finds the listener blind to DNR in Firefox, Firefox's popup shows the controls without the list |
| DV-07 | Plan, Phase 4: the clipboard from "`src/offscreen.ts` or the content script" | Only `execCommand("copy")` in an offscreen document reached the clipboard; `writeText` failed ([ARCH-05](audit/architecture.md)) | Offscreen document with `execCommand` in Chrome, the event page in Firefox (`AD-06`); `offscreen` and `clipboardWrite` join Chrome's permissions |
| DV-08 | Plan, Phase 6: a Firefox manifest variant with `background.scripts` and `gecko.id`; the spike checks `removeParams` and a test route | Firefox has no offscreen document, no service worker, no DNR badge, no `getMatchedRules` ([ARCH-03](audit/architecture.md)); new extensions must declare `data_collection_permissions` from Firefox 140 ([CMP-01](audit/compliance.md)) | The Firefox manifest also carries `data_collection_permissions: { required: ["none"] }` and `strict_min_version` 140, and has no `offscreen` permission; the spike also checks `onBeforeRedirect` after a DNR redirect, `storage.session` and the event-page copy; no badge in either browser |
| DV-09 | Plan, Phase 7, and the brief's draft: a privacy policy saying "no data collected" | The Chrome Web Store counts URLs handled only on the device as user data to disclose ([CMP-03](audit/compliance.md)) | The policy and the store form say web browsing activity is handled on the device only, for cleaning and the popup's list, never transmitted, not kept past the tab; settings stay on the device; the owner approves the words |
| DV-10 | Plan, Phase 7: "a zip step" producing the two store packages | Firefox Add-ons wants the source and build steps of a bundled build, reproducible to the same code ([CMP-02](audit/compliance.md)) | The zip step also writes a source archive with the lock file and one build command; the build is deterministic; the Firefox bundle is not minified |
| DV-11 | Plan, Phase 5: kept parameters "stored in `chrome.storage.sync`" | With sync on, the vendor carries the data off the machine ([CMP-05](audit/compliance.md)) | `storage.local`, reversible (`AD-04`); the owner reviews it |
| DV-12 | Plan, Phase 7: `declarativeNetRequestWithHostAccess`, `contextMenus`, `storage`, `offscreen` if used, `<all_urls>` | The popup's list needs `webRequest` (`DV-06`), the copy `clipboardWrite` (`DV-07`); `declarativeNetRequestFeedback` must not ship ([SEC-03](audit/security.md)); a narrower host list stops cleaning silently ([SEC-02](audit/security.md)) | Chrome: `declarativeNetRequestWithHostAccess`, `webRequest`, `contextMenus`, `storage`, `offscreen`, `clipboardWrite`, host `<all_urls>`; Firefox the same without `offscreen`; each added in the slice that uses it ([CMP-04](audit/compliance.md)) |
| DV-13 | Brief and plan: the popup shows a count and an off switch | Without host access cleaning stops with no error ([ARCH-07](audit/architecture.md)) | The popup also shows when the site is not allowed, with a control to grant it (`AD-08`), in Phase 4 |
| DV-14 | Plan, Phase 7: Firefox's policies as read now | They change on 1 December 2026 ([CMP-06](audit/compliance.md)) | Phase 7 reads the policies in force on the day it submits |
| DV-15 | Plan, Phase 6: a spike settles whether Firefox runs `removeParams` and `onBeforeRedirect`, and the strip test runs in Firefox if a route is found | Fetching and running a Firefox binary was refused in the build session (2026-11-01), so no Firefox ran; MDN's compatibility data is the only evidence for Firefox's DNR, `storage.session` and `webRequest` behaviour | `dist-firefox/` is built from the same code with its own manifest (event page, no offscreen, `data_collection_permissions`, Firefox 140); the gate runs `web-ext lint` (0 errors) and the manifest tests; the copy runs in the event page when `chrome.offscreen` is absent; the owner loads it in Firefox once (`about:debugging`) before the Firefox Add-ons submission, and decides whether CI gets a Firefox run. From 2026-11-02, CI's `firefox` job loads the build into the runner image's Firefox through geckodriver and checks the corpus's test-host URLs against a local server (`tests/firefox/strip.firefox.ts`); hosts on Firefox's HTTPS-preload list are not covered there. The owner said Firefox may be dropped if this cannot be made to work |
| DV-16 | The brief: tracking is removed from parameters, never from a path | Amazon tracks in the path (`/Name/dp/<id>/ref=...`), which no parameter rule reaches | `rewriteLink` cuts the path to `/dp/<id>` in links and copies only (`AD-11`); the address bar is untouched |
| DV-17 | Plan, Phase 6: Firefox on the desktop | The owner asked for Firefox for Android (UC-12); nothing here can run it | The Firefox manifest declares `gecko_android` from 142; the background skips menus and shortcuts where the browser has none; `web-ext lint` passes with no Android warning; no Android browser has run it, so a manual load on a phone is the owner's; on Android the popup's "Copy clean link of this page" button is the way to copy |
| DV-18 | Owner, 2026-11-04: the interface in Spanish, German and French | The sentences the core builds (why a name is refused, what an import file holds, why a file is refused) are tested word for word in English | They stay English for now; the interface around them is translated. Translating them means the core returning message keys, a later change. **Closed 2026-11-04:** the core now takes these sentences from the translations too (`translate`, English outside the extension, so its tests read the same words); `tests/e2e/welcome.spec.ts` shows a refusal in German |
| DV-19 | Owner, 2026-11-04: copy selected text with clean links | Chrome passes a selection to a menu handler with its line breaks turned into spaces | Every word is kept and every link cleaned; line breaks are lost. Reading the selection from the page keeps them, at the cost of a script run in the page on each copy. **Closed 2026-11-04:** the background asks the page's content script for the selection (a message only the extension may send), which keeps the line breaks; the menu's text is the fallback where a page cannot answer |
| DV-20 | Plan, decisions: Chrome and Firefox; R15, R17, R27, R40 | Owner, 2026-11-04: focus on the Chrome release; every browser but Chrome waits until after it | `main` builds, tests and packages Chrome only: no `dist-firefox/`, no Firefox manifest, no `web-ext lint` check, no CI `firefox` job, no source archive (only Firefox Add-ons asked for it). The Firefox, Firefox for Android and Edge work stays whole on the branch `browsers/firefox-edge` (from `main` at ea788ee), where DV-15 and DV-17 still describe it. The shared code keeps its guards for a browser without menus, shortcuts or an offscreen document, and the core keeps its Firefox query style, so that branch merges back with little conflict. To reverse: merge `main` into that branch, then that branch into `main` |
| DV-21 | [TypeScript conventions](rules/typescript-conventions.md): data that crosses a boundary is parsed with a Zod schema | Zod was more than half of the script every page loads, for four small shapes | Stored settings, preferences and settings files are parsed by hand in `src/core/settings.ts`, `src/core/preferences.ts` and `src/core/settings-file.ts`, on the checks of `src/core/stored-shapes.ts`; the refusal tests are the same. To reverse: add `zod` back and write those three parsers as schemas |
| DV-22 | Phase 7: `web-ext build` writes the store package | All ten findings of `npm audit` came through `web-ext`, and the Chrome package needs only a zip | `scripts/zip.ts` writes the package, the same bytes for the same files; `tests/zip.test.ts` reads it back. `browsers/firefox-edge` still needs `web-ext lint`. To reverse: restore the dependency and call it from `scripts/package.ts` |

## Traceability matrix

The metric column names the [key metrics](KEY_METRICS.md) that measure each capability.

| Use case | Capability | Data | Audit finding | Eval category | Metric |
|---|---|---|---|---|---|
| UC-01 | CAP-01: strip tracking names from every navigation (the rule writer, `AD-01`, `AD-02`) | DA-01, DA-02, DA-03 | ARCH-01, ARCH-02, ARCH-06, DQ-01, DQ-04, SEC-02, PERF-01, PERF-02 | EC-01, EC-02, EC-03, EC-04, EC-05 | NS-01, GR-01, GR-02 |
| UC-01 | CAP-02: `cleanUrl`, byte-compatible with DNR (`AD-03`) | DA-01 | DQ-02, DQ-03 | EC-01, EC-02, EC-03 | DR-01 |
| UC-02 | CAP-03: skip redirect wrappers, `http:`/`https:` only | DA-01, DA-05 | ARCH-04, SEC-01 | EC-06 | DR-04, GR-01, GR-02 |
| UC-03 | CAP-04: the per-tab count and list of what was removed (`AD-05`) | DA-04 | ARCH-03, SEC-03, PERF-03, DQ-02 | EC-07, EC-03 | DR-02 |
| UC-03 | CAP-05: say when the site is not allowed (`AD-08`) | DA-04 | ARCH-07 | EC-07 | DR-02 |
| UC-04 | CAP-06: off on this site | DA-02, DA-03 | ARCH-02, CMP-05 | EC-08, EC-05 | DR-03 |
| UC-05 | CAP-07: keep one name on one site (`AD-02`, `AD-04`, `AD-09`) | DA-02, DA-03 | ARCH-01, ARCH-02, PERF-02, CMP-05 | EC-09, EC-05 | DR-03 |
| UC-06 | CAP-08: "Copy clean link" (`AD-06`) | DA-01 | ARCH-05, DQ-02, DQ-03 | EC-10, EC-01 | DR-04 |
| UC-01 to UC-06 | CAP-09: the Firefox build | DA-01 to DA-04 | ARCH-03, CMP-01, CMP-02 | EC-11, EC-01, EC-02 | GR-03; NS-01, DR-01, DR-02 in Firefox if Phase 6 finds a route |
| UC-01 to UC-06 | CAP-10: nothing leaves the machine; the store packages | All | SEC-02, SEC-04, CMP-02, CMP-03, CMP-04, CMP-06 | EC-11 | GR-03 |

### Capabilities

| Id | Capability | Use cases | Phase |
|---|---|---|---|
| CAP-01 | Strip tracking names from every navigation | UC-01 | 1, 2 |
| CAP-02 | `cleanUrl`, byte-compatible with DNR | UC-01, UC-03, UC-06 | 1, 2 |
| CAP-03 | Skip redirect wrappers | UC-02 | 3 |
| CAP-04 | The per-tab count and list | UC-03 | 4 |
| CAP-05 | Say when the site is not allowed | UC-03 | 4 |
| CAP-06 | Off on this site | UC-04 | 4 |
| CAP-07 | Keep one name on one site | UC-05 | 5 |
| CAP-08 | Copy clean link | UC-06 | 4 |
| CAP-09 | The Firefox build | UC-01 to UC-06 | 6 |
| CAP-10 | Nothing leaves the machine; the store packages | UC-01 to UC-06 | 1, 7 |

## Tracer bullet

**The feature:** Phase 1 of the plan, `utm_source` stripped end to end. A visit to a local server URL
with `utm_source` reaches the server without it, the address bar shows the clean URL, and the server
saw exactly what `cleanUrl` returns.

**The layers it crosses:**

1. Rule data: `src/rules/data.ts`, holding `utm_source` alone.
2. The core: `src/core/clean-url.ts`.
3. The rule builder: `src/core/dnr-rules.ts`, producing the global rule.
4. The background: `src/background.ts`, writing the dynamic ruleset at `onInstalled` and
   `onStartup` (`AD-01`).
5. The manifest: `src/manifest.ts` (Chrome), with `declarativeNetRequestWithHostAccess` and
   `<all_urls>` only; `storage` and the rest arrive with their slices.
6. The build: `scripts/build.ts`, esbuild into `dist/`.
7. The browser's DNR engine, and a local server.
8. The tests: `tests/clean-url.test.ts`, `tests/rules.test.ts` (EC-05's first cases),
   `tests/e2e/strip.spec.ts` (EC-04 and the first EC-03 case), with the ready signal.
9. The gate (`ts-e2e` in `scripts/checks.conf`) and CI's Chromium job.

There is no popup, storage, content script or store package in it: each comes with the slice that
needs it.

**The command that proves it:**

```bash
npm run build && make gate && make check C=ts-e2e
```

Green on the pull request's CI as well. What it is there to prove wrong first: that a dynamic rule
written at install cleans the first navigation the test makes once the rule is present, and that
`cleanUrl` and Chromium agree. Anything it shows wrong goes into the register above before Phase 2.

**The slices after it, in order:**

1. Phase 2: the parameter list and the corpus (CAP-01, CAP-02; EC-01 to EC-03 across the corpus).
2. Phase 3: redirect wrappers (CAP-03).
3. Phase 4: copy clean link, the popup's count and list, site access, off on this site (CAP-04,
   CAP-05, CAP-06, CAP-08).
4. Phase 5: keep a parameter on a site (CAP-07).
5. Phase 6: Firefox, starting with its spike (CAP-09).
6. Phase 7: hardening and the two stores (CAP-10).

## Cut order

First to go if time runs short, the plan's order with what each cut does to this design:

1. **Popup counts.** The number goes; the list of removed names, the site-access notice and the off
   switch stay.
2. **Per-host parameter rules.** The builder writes the global rule and exemption rules only.
3. **Automated Firefox browser tests.** `web-ext lint`, EC-01, EC-02, EC-05, EC-11 and a manual
   check stay.
4. **Firefox Add-ons submission.** The Firefox build stays buildable.
5. **Chrome Web Store submission.** The unpacked install still works.

**Never cut:** the invariants of the plan; the clean address bar; the must-not-touch corpus (EC-02);
DNR parity (EC-03), which is what makes the popup believable; the dynamic ruleset that keeps
exemptions honoured; per-site kept parameters, the owner's differentiator; the site-access notice,
which costs one call and answers "doesn't work".

## Not built

| Designed or considered | Why it is left out |
|---|---|
| A static ruleset | Undoes exemptions ([ARCH-02](audit/architecture.md)); `AD-01` says how to bring it back |
| `getMatchedRules` and `declarativeNetRequestFeedback` | A history warning, unpacked builds only, none in Firefox ([SEC-03](audit/security.md)) |
| A toolbar badge count | Firefox has no DNR badge ([ARCH-03](audit/architecture.md)); the popup's list answers UC-03 |
| Settings sync, within or across browsers | Off the machine through the vendor (`AD-04`); across browsers it would need a channel of our own, which the brief forbids |
| Remote rule updates | "Nothing leaves my machine"[^brief]; rules ship in releases |
| Server-side shorteners | A fetch, which is the tracking[^brief] |
| Case-insensitive and percent-decoded names | Disagreement with DNR ([DQ-02](audit/data-quality.md)) |
| Cleaning a page's own requests | `AD-07` |
| An options page | Every setting is reached from the popup, where the user is when a site breaks |
| A copy-only mode | Cut at the users gate; UC-06 works where the site is off ([USERS.md](USERS.md)) |

[^brief]: [BRIEF.md](../BRIEF.md), the quoted brief.
[^plan]: [PLAN.md](PLAN.md).
[^deliverables]: [DELIVERABLES.md](DELIVERABLES.md).
[^audit]: [AUDIT.md](AUDIT.md) and its areas under [audit/](audit/index.md).
[^users]: [USERS.md](USERS.md).
[^reviews]: [URL Cleaner's reviews](research/url-cleaner-reviews.md).
[^bcd-storage]: MDN browser-compat-data, `storage.json`, read 2026-11-01.
[^owner-run]: The owner's instructions for this gate run, 2026-11-01.
