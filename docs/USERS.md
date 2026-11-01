---
type: Users
title: "Users: who Link Cleaner is for, the moments it serves and what it refuses"
description: The owner as the primary persona, three store users drawn from URL Cleaner's reviews who mark the extension's trust boundaries, the pages and requests it refuses, the moments in a day of browsing and the six use cases that trace to them.
tags: [users, gate]
status: stable
generated: { by: claude-code/2.1.316, at: 2026-11-01T20:55:30Z }
sources:
  - id: brief
    resource: ../BRIEF.md
  - id: plan
    resource: PLAN.md
  - id: deliverables
    resource: DELIVERABLES.md
  - id: audit
    resource: AUDIT.md
  - id: reviews
    resource: research/url-cleaner-reviews.md
  - id: owner-run
    resource: "The owner's instructions for this gate run, 2026-11-01, as the launching agent passed them: the owner is the primary user, store users are real personas, the boundary is the extension's own, conservative labelled assumptions over stopping"
verified:
  - { by: human:nickharder, at: 2026-11-01T20:50:13Z }
  - { by: human:nickharder, at: 2026-11-01T21:10:15Z }
approved_sha256: dbd2c22941bcca607f241d14127041a9777bf6fffde70f9bc1a5dafc73ba41d4
---

# Users: who Link Cleaner is for

**How to read this draft.** Every field below is filled. A field that the brief, the plan, the audit
or URL Cleaner's reviews[^reviews] answer cites them. A field that none of them answers carries
**Assumption:**, a conservative guess grounded in the reviews, for the owner to confirm or correct
at their review after the architecture gate[^owner-run]. No number appears without a source:
where a count would have to be guessed, the field says so and says what the design assumes instead.

## The setting

- **What the product is:** a Manifest V3 extension for Chrome and Firefox that cleans tracking
  parameters from every navigation before the request leaves the browser, skips redirect wrappers,
  offers "Copy clean link", and shows in a popup what it removed on this tab, with a per-site off
  switch and a per-site kept parameter[^brief][^plan].
- **Who runs it:** one person, in their own browser, on their own machine. There is no server, no
  account, no organisation and no administrator[^brief].
- **Where it is installed:** unpacked by the owner first; then from the Chrome Web Store and Firefox
  Add-ons, by people the owner will never meet ([R16, R17](DELIVERABLES.md))[^deliverables].
- **The alternative everyone already has:** URL Cleaner, about 7,000 users and 3.5 of 5 from 11
  ratings, which cleans a link only when it is copied[^reviews]; and, for anyone without an
  extension, deleting the query by hand in the address bar.
- **There are no roles.** The only authorization boundary is the extension's own trust boundary:
  the user and the extension's own pages on one side, every web page and site on the other
  ([the trust boundary](#the-trust-boundary-in-the-systems-own-terms))[^owner-run].

## Primary persona

### P-01: The owner, a privacy-minded person who wants it automatic and local

| Field | |
|---|---|
| Name and role | The project's owner, using Link Cleaner for themself first[^owner-run]. |
| Account they sign in with | None to Link Cleaner: it has no account[^brief]. Their browser profile may be signed in to Google or Mozilla sync; that matters only if settings live in `storage.sync` ([CMP-05](audit/compliance.md)). |
| Setting | One person, one machine, Chrome and Firefox both installed, using both ([R15](DELIVERABLES.md)). **Assumption:** a laptop, a personal and possibly a work profile. |
| Volume | Not measured; the owner to state. The design assumes every navigation of the day passes through it, so it is the cost per navigation that counts: about 8 ms locally ([PERF-01](audit/performance.md)). |
| A full day, by the clock | **Assumption:** 08:30 opens a newsletter in webmail and clicks through (`utm_*`, `mc_eid`); 10:00 searches and clicks a result through `google.com/url?q=`; 12:30 opens a link a friend sent from a social app (`fbclid`, `igshid`, `si`); 15:00 sends a product link to someone; 18:00 watches a YouTube video someone linked at a timestamp; 21:00 a shopping site misbehaves after a click. |
| Tools and screens, in order | Mail client or webmail → the browser's address bar and the page → the page's links (hover shows the target) → the right-click menu (copy link address) → a chat app to paste into → today, the address bar again to delete `?utm_…` by hand. |
| What they type and read | They type URLs and searches; they read the address bar, the hover target and, once installed, the popup's list of removed names. |
| Interruptions and environment | Ordinary desk and sofa browsing; links arrive from other apps at any moment. Nothing about the physical setting constrains the product. |
| Trust posture | Treats "it says it cleaned" as unproven until they can see it: the clean address bar, and the names removed on this tab ([R3, R8](DELIVERABLES.md)). Accepts "nothing removed here" as an answer; does not accept silence when cleaning has stopped ([ARCH-07](audit/architecture.md)). |
| Tolerances | Latency: no delay they can perceive; the architecture sets the number, from about 8 ms measured locally ([PERF-01](audit/performance.md)). Misses: none on a name the rule list carries (the corpus); names not on the list are accepted misses. Never acceptable: a page that goes somewhere other than where the link pointed ([R4](DELIVERABLES.md)); any request of the extension's own ([R11](DELIVERABLES.md)). |
| Must never be shown | A claim of cleaning that did not happen; a popup that disagrees with the address bar ([DQ-02, DQ-03](audit/data-quality.md)). |
| Authorization scope | The user scope of [the trust boundary](#the-trust-boundary-in-the-systems-own-terms): all of it, as the user who installed it. |
| Success | Every link they open lands clean in the address bar without their doing anything, and they can see on the popup what was taken off. |

## Secondary personas and anti-personas

The three secondary personas are store users, real once the extension is published
([R16, R17](DELIVERABLES.md)). Each is drawn from URL Cleaner's reviews[^reviews], and each marks one
edge of the trust boundary below.

### The trust boundary, in the system's own terms

There are no accounts and no roles[^brief]. What can act, and on what:

| Actor | Runs as | May | May not |
|---|---|---|---|
| The user | The browser's own UI: the toolbar popup, the context menu, the extension's settings in the browser | Turn cleaning off for a site; keep a named parameter on a site; copy a clean link; grant or withhold site access; allow or not in private windows | Nothing is closed to them: it is their extension |
| The extension's own pages and background | The extension's origin (`chrome-extension://…`, `moz-extension://…`), with `declarativeNetRequestWithHostAccess`, `<all_urls>` and, per slice, `contextMenus`, `storage`, `offscreen`, `clipboardWrite` and the passive `webRequest` listener ([SEC-02](audit/security.md), [ARCH-03](audit/architecture.md), [ARCH-05](audit/architecture.md)); the architecture settles the list | Write the redirect and allow rules; keep the per-tab list and the user's site settings in extension storage | Make a network request of its own ([R11](DELIVERABLES.md)) |
| The content script | An isolated world inside each page | Read and rewrite the page's `<a href>` for known wrappers; tell the background what it unwrapped | Take orders from the page; set an `href` to anything but `http:` or `https:` ([SEC-01](audit/security.md)) |
| A web page or site | Its own origin, untrusted | Be cleaned | Change a setting, read the per-tab list, exempt itself, or have a crafted link turned into script |

Two platform edges the user controls, both outside the extension's code: **site access** (a user
who limits it to some sites stops cleaning elsewhere, silently, [ARCH-07](audit/architecture.md)),
and **private windows** (**Assumption:** both browsers keep an extension out of private windows
until the user allows it; not probed in the audit, the architecture to confirm).

### P-02: The store user who left another cleaner because it "didn't work"

| Field | |
|---|---|
| Name and role | Someone who installs from a store after a cleaner failed them: URL Cleaner's reviews of 2026-04-17 ("fails to get rid of UTM"), 2025-11-26 ("Doesnot work") and 2025-09-30 ("Didn't work"), which 10 of 11 found helpful, and 2024-04-04 ("still garbage in the address bar"), 13 of 15[^reviews]. |
| Account they sign in with | None to Link Cleaner; a Google or Mozilla account to install from the store. |
| Setting | **Assumption:** one person, their own computer, one browser, Chrome or Firefox. |
| Volume | Not known; no store user has been counted. The design assumes it is every navigation, as for P-01. |
| A full day, by the clock | **Assumption:** the same shape as P-01's, with one moment that matters: 09:15, a link from a newsletter opens and the address bar still shows `?utm_source=…`, and they judge the extension on that one look. |
| Tools and screens, in order | The store listing → the install prompt with its permission warning ([CMP-04](audit/compliance.md)) → a tracked link → the address bar → the toolbar popup → the store's review form, if it failed. |
| What they type and read | They read the address bar and the permission warning; they type almost nothing; they write a one-line review. |
| Interruptions and environment | **Assumption:** they test once or twice and decide within minutes; then they stop looking. |
| Trust posture | Low after one failure: the reviews uninstall on "doesn't work" without saying what they tried[^reviews]. "Nothing to remove here" is acceptable only if the popup says it. |
| Tolerances | Latency as P-01. Misses: a visible `utm_` in the address bar is the failure they uninstall over[^reviews]. Never acceptable: cleaning that has stopped with no word, as when site access is limited ([ARCH-07](audit/architecture.md)). |
| Must never be shown | A count of zero with no reason when cleaning cannot run on this site; a broad permission without the reason for it in the listing ([CMP-04](audit/compliance.md)). |
| Authorization scope | The user scope. This persona marks the **site access** edge: they may have limited the extension to some sites, and the popup must say so and offer to grant it ([ARCH-07](audit/architecture.md)). |
| Success | The first tracked link they open after installing lands clean in the address bar, and the popup shows what came off. |

### P-03: The store user whose site needs a parameter kept

| Field | |
|---|---|
| Name and role | The reviewer of 2026-10-11: "Some sites need args to work. It would [be] more useful if users could add domains with exempted args (ie. youtube)"[^reviews]. |
| Account they sign in with | None to Link Cleaner; their browser profile may sync settings ([CMP-05](audit/compliance.md)). |
| Setting | **Assumption:** one person, their own computer, a heavy user of one or two sites whose links carry a functional parameter, such as a YouTube timestamp `t` ([DQ-04](audit/data-quality.md) lists `t` as functional). |
| Volume | Not known. **Assumption:** the exemption is set once or twice and then lives for months. |
| A full day, by the clock | **Assumption:** 20:00, opens a shared video link at a timestamp; it starts at 0:00; they open the popup, keep `t` on youtube.com, and the next link works. |
| Tools and screens, in order | The shared link → the page, broken → the toolbar popup → the site's controls in the popup → the page again. |
| What they type and read | They read the popup's list of removed names to find the one that mattered; they choose it rather than type it. |
| Interruptions and environment | Mid-task: the broken page interrupts what they meant to do. |
| Trust posture | Wants the smallest fix: keep one name on one site, not turn the whole site off[^reviews]. |
| Tolerances | The kept name must stay kept on that site and its subdomains and be removed everywhere else ([R10](DELIVERABLES.md)). Never acceptable: the exemption silently undone ([ARCH-02](audit/architecture.md) shows the planned design undoes it). |
| Must never be shown | An exemption shown as set that the rules do not honour. |
| Authorization scope | The user scope. This persona marks the **settings storage** edge: the kept names are browsing information, kept in extension storage, and leave the machine through the vendor's sync if `storage.sync` is chosen ([CMP-05](audit/compliance.md)). |
| Success | They keep `t` on youtube.com in two clicks and every later video link starts at its timestamp, with every tracker still removed. |

### P-04: The store user who wants a clean link on demand

| Field | |
|---|---|
| Name and role | The reviewers of 2025-10-20 (copies a clean link in one click, "instead of being always-on"; broke nothing) and 2024-12-14 (cuts the tracking and copies in one click)[^reviews]. |
| Account they sign in with | None to Link Cleaner. |
| Setting | **Assumption:** one person who shares links often, to chat or mail, and distrusts tools that change pages by themselves. |
| Volume | Not known. **Assumption:** a few shared links a day. |
| A full day, by the clock | **Assumption:** 11:00, right-clicks a product link, copies it clean, pastes it into a chat; 16:00 the same with an article; on a site they have turned cleaning off for, the copy still comes out clean. |
| Tools and screens, in order | The page → right-click on the link → the context menu → the chat or mail app → paste. |
| What they type and read | They read the menu item and the pasted link; they type the message around it. |
| Interruptions and environment | Mid-conversation: the copy must be one action and must not take focus away. |
| Trust posture | Trusts what they can see in the pasted text; distrusts anything always-on that might break a page[^reviews]. |
| Tolerances | The copied link must be the cleaned form of exactly the link they clicked, and the same as the address bar would show ([DQ-02, DQ-03](audit/data-quality.md)). Never acceptable: a copied link that goes somewhere else. |
| Must never be shown | A permission prompt at the moment of copying. |
| Authorization scope | The user scope. This persona marks the **explicit action** edge: "Copy clean link" acts on the user's gesture and works even where automatic cleaning is off for the site[^brief]. |
| Success | One right-click gives them a clean link to paste, on any site. |

### AP-01: A web page that crafts links to abuse the unwrapper

- **Who:** any page or site, since the content script runs in all of them. It plants a wrapper
  link whose target is `javascript:` or `data:`, or a malformed or double-encoded target
  ([SEC-01](audit/security.md)), or posts messages hoping the extension acts on them.
- **How it is recognised:** the decoded target's parsed protocol is anything but `http:` or
  `https:`, or the target does not parse; a message that does not come from the extension's own
  content script or popup.
- **What the product does:** leaves the original `href` untouched and acts on nothing the page
  says.

### AP-02: A site that wants its tracking to survive or to exempt itself

- **Who:** a site or its marketing tooling that would keep its parameters on links, or turn the
  extension off for itself.
- **How it is recognised:** it has no channel to be recognised by: the per-site switch and the kept
  parameters are written only from the popup, by the user.
- **What the product does:** cleans it as any other site, until the user decides otherwise.

### AP-03: Someone who wants server-side shorteners or remote rule updates

- **Who:** a user who asks for t.co, lnkd.in or bit.ly to be unwrapped, or for the rule list to
  update itself from a server.
- **How it is recognised:** the request needs a network fetch by the extension.
- **What the product does:** refuses: unwrapping a shortener means fetching it, which is the
  tracking, and remote rules break "nothing leaves my machine"[^brief][^plan]. New rules ship in
  releases.

## Moments in the day

| Moment | Clock time | 30 seconds before | The question, in their own words | What they open today | Time available | What they do with the answer |
|---|---|---|---|---|---|---|
| A. The newsletter click (P-01, P-02) | **Assumption:** 08:30 | Reading a newsletter in webmail | "Is this link still tracking me?" | The address bar, by eye; URL Cleaner cleans only a copy[^reviews] | A glance, under a second | Read on if clean; if not, P-02 uninstalls[^reviews] |
| B. The search result (P-01) | **Assumption:** 10:00 | Searching | "Why does this go through google.com/url first?" | Nothing: they click and are redirected | None: the click is already made | Land on the real page |
| C. The proof (P-01, P-02) | **Assumption:** 09:15, after a link opens | Opened a tracked link just after installing | "Did it actually remove anything here?" | The address bar; URL Cleaner offers no proof[^reviews] | A few seconds | Trust it and stop checking, or report it broken |
| D. The broken page (P-01, P-03) | **Assumption:** 21:00 or 20:00 | Clicked a link to a site that now misbehaves | "Is the cleaner breaking this site?" / "Can I keep the timestamp?" | Today: disable the whole extension or live with it | Under a minute, mid-task | Turn the site off, or keep one parameter, and reload |
| E. The share (P-01, P-04) | **Assumption:** 15:00 or 11:00 | Found a link worth sending | "Give me this link without the junk" | Copy link address, then delete the query by hand; or URL Cleaner's one click[^reviews] | A few seconds, mid-conversation | Paste it into chat or mail |

## Use cases

### UC-01: Is the link I opened still tracking me?

- **Moment:** A.
- **Questions:** "Is this link still tracking me?"; "Why is `utm_source` still in the address bar?"
- **Data it needs, and where it lives:** the navigation URL, in the browser's network stack; the
  rule data of exact names ([DQ-01](audit/data-quality.md)), bundled with the extension.
- **Required latency:** no delay the user perceives; about 8 ms measured locally
  ([PERF-01](audit/performance.md)); the architecture sets the ceiling.
- **What a wrong answer costs, and to whom:** a missed name tracks P-01 and P-02, and loses P-02
  for good[^reviews]; a removed functional name breaks the page for anyone ([R4](DELIVERABLES.md)).
- **Why this and not what they have:** URL Cleaner leaves the address bar dirty and cleans only a
  copy, the review 13 of 15 found helpful[^reviews]; deleting the query by hand happens after the
  request has already gone.
- **Refusals:** leaves a URL byte for byte when no listed name is in it; never touches a value,
  only names ([DQ-04](audit/data-quality.md)); does nothing where the user turned the site off.
- **Turns or chained tools:** none; one rule, applied in the network stack.
- **Eval categories that guard it:** the tracked corpus and the must-not-touch corpus
  (`tests/corpus/`); the browser test that the server never sees the name and the address bar is
  clean after a typed URL and a click ([ARCH-06](audit/architecture.md)).
- **Metric that proves it:** [NS-01](metrics/NS-01.md), tracked links that land clean; guarded by [GR-01](metrics/GR-01.md) and [GR-02](metrics/GR-02.md).
- **Grounded in:** the reviews of 2024-04-04 and 2026-04-17[^reviews]; [R2, R3, R4](DELIVERABLES.md).

### UC-02: Take me to the real page, not the redirect

- **Moment:** B.
- **Questions:** "Why does this go through google.com/url first?"; "Skip Facebook's link page."
- **Data it needs, and where it lives:** the page's `<a href>`, in the page; the wrapper hosts and
  their target parameter, bundled ([ARCH-04](audit/architecture.md)).
- **Required latency:** before the click completes: the `href` is rewritten on the page and on
  `mousedown`/`auxclick`[^plan].
- **What a wrong answer costs, and to whom:** a `javascript:` or `data:` target turned into a live
  link runs script in the page's origin, a cost to the user's session on that site
  ([SEC-01](audit/security.md)); a wrong target sends them somewhere else.
- **Why this and not what they have:** URL Cleaner's reviews mention no unwrapping[^reviews]; today
  the wrapper sees the click before the user reaches the page.
- **Refusals:** any target not `http:` or `https:` after parsing; a target that does not parse;
  server-side shorteners ([AP-01](#ap-01-a-web-page-that-crafts-links-to-abuse-the-unwrapper),
  [AP-03](#ap-03-someone-who-wants-server-side-shorteners-or-remote-rule-updates)).
- **Turns or chained tools:** none; decode, check, clean, rewrite, in one step.
- **Eval categories that guard it:** the unwrap unit cases, one per wrapper, with `javascript:`,
  `data:`, mixed case and double encoding refused ([SEC-01](audit/security.md)); a browser test on a
  page of wrapped links.
- **Metric that proves it:** [DR-04](metrics/DR-04.md), wrapped and copied links reach the real, clean target; its refusals by [GR-01](metrics/GR-01.md).
- **Grounded in:** the brief[^brief]; [R5](DELIVERABLES.md).

### UC-03: Did it actually remove anything here?

- **Moment:** C.
- **Questions:** "Did it actually remove anything here?"; "Why isn't it cleaning on this site?"
- **Data it needs, and where it lives:** the redirects on this tab, from a passive
  `webRequest.onBeforeRedirect` listener and `cleanUrl`, kept in the extension's memory for the tab
  ([ARCH-03](audit/architecture.md)); whether the extension holds host access to the tab's site
  ([ARCH-07](audit/architecture.md)).
- **Required latency:** the popup opens with the list already there. **Assumption:** as fast as any
  popup opens; the architecture sets the number.
- **What a wrong answer costs, and to whom:** a list that disagrees with the address bar costs the
  product the trust it exists to win, from P-02 above all ([DQ-02](audit/data-quality.md)); a zero
  with no reason when access is withheld is URL Cleaner's "doesn't work" again
  ([ARCH-07](audit/architecture.md)).
- **Why this and not what they have:** "doesn't work" reviews, 10 of 11 found helpful, had no way to
  check[^reviews]; reading the address bar shows what is left, not what was taken.
- **Refusals:** says "nothing removed on this tab" rather than a guess; says "this site is not
  allowed" with the control to grant it, rather than a zero.
- **Turns or chained tools:** none for the user; inside, the listener and `cleanUrl` feed one list.
- **Eval categories that guard it:** the per-tab tally unit tests; a browser test that the popup
  lists the removed names after a tracked visit; one that it names a site without access.
- **Metric that proves it:** [DR-02](metrics/DR-02.md), the popup's proof matches what was removed, resting on [DR-01](metrics/DR-01.md).
- **Grounded in:** the reviews of 2026-04-17, 2025-11-26 and 2025-09-30[^reviews];
  [R7, R8](DELIVERABLES.md).

### UC-04: This site broke: turn it off here

- **Moment:** D.
- **Questions:** "Is the cleaner breaking this site?"; "Turn it off for this site."
- **Data it needs, and where it lives:** the tab's host; the list of sites turned off, in extension
  storage (`storage.local` or `storage.sync`, the owner's choice at the architecture gate,
  [CMP-05](audit/compliance.md)).
- **Required latency:** the next load of the site is uncleaned; **Assumption:** the popup reloads
  the tab for them.
- **What a wrong answer costs, and to whom:** a switch that does not hold leaves the user with a
  broken site and no remedy but uninstalling; a switch that leaks to other sites stops cleaning
  where they did not ask.
- **Why this and not what they have:** today the only remedy is to disable the whole extension in
  the browser's settings, which stops it everywhere.
- **Refusals:** a page cannot turn itself off
  ([AP-02](#ap-02-a-site-that-wants-its-tracking-to-survive-or-to-exempt-itself)).
- **Turns or chained tools:** none.
- **Eval categories that guard it:** the allow-rule builder's unit tests; a browser test that with
  the site off its tracked URL is untouched and another site's is cleaned.
- **Metric that proves it:** [DR-03](metrics/DR-03.md), site settings hold where they are set and nowhere else.
- **Grounded in:** the brief[^brief]; the review of 2026-10-11[^reviews]; [R9](DELIVERABLES.md).

### UC-05: Keep the parameter this site needs

- **Moment:** D.
- **Questions:** "Can I keep the timestamp?"; "Keep `t` on YouTube and clean the rest."
- **Data it needs, and where it lives:** the names removed on this tab (UC-03's list), to choose
  from; the kept names per site, in extension storage ([CMP-05](audit/compliance.md)); the dynamic
  ruleset that must hold every redirect rule for an exemption to stick
  ([ARCH-01, ARCH-02](audit/architecture.md)).
- **Required latency:** as UC-04.
- **What a wrong answer costs, and to whom:** an exemption undone, which the audit shows the planned
  design would do ([ARCH-02](audit/architecture.md)), leaves P-03 broken while the popup says it is
  fixed; an exemption that leaks to other hosts leaves a tracker in place for everyone.
- **Why this and not what they have:** the request URL Cleaner's reviewer left unanswered[^reviews];
  turning the whole site off keeps every tracker too.
- **Refusals:** a name is kept only on the site the user chose and its subdomains; a page cannot add
  one; the number of exemptions is capped under the dynamic rule limit
  ([PERF-02](audit/performance.md)).
- **Turns or chained tools:** two steps for the user, see the list and keep one name; no chained
  tools.
- **Eval categories that guard it:** exemption unit tests (that host and subdomains, nowhere else);
  a browser test with `t` kept on one host and removed on another.
- **Metric that proves it:** [DR-03](metrics/DR-03.md), site settings hold where they are set and nowhere else.
- **Grounded in:** the review of 2026-10-11[^reviews]; [R10](DELIVERABLES.md).

### UC-06: Give me this link without the junk

- **Moment:** E.
- **Questions:** "Give me this link without the junk"; "Copy it clean."
- **Data it needs, and where it lives:** the link's URL from the context menu event; the bundled
  rule data and wrapper list; the clipboard, through an offscreen document in Chrome and the event
  page in Firefox ([ARCH-05](audit/architecture.md)).
- **Required latency:** **Assumption:** done before they switch to the other app.
- **What a wrong answer costs, and to whom:** a copied link that goes elsewhere, or still tracks,
  reaches the person it is shared with, not only the user.
- **Why this and not what they have:** URL Cleaner does this well and its reviewers like it[^reviews];
  Link Cleaner keeps it and makes it agree with the address bar, and it works where automatic
  cleaning is off. Without an extension: copy, then edit by hand.
- **Refusals:** a link that is not `http:` or `https:` is copied as it is, or not offered
  (**Assumption:** the architecture chooses).
- **Turns or chained tools:** none for the user; inside, menu → `cleanUrl` → clipboard.
- **Eval categories that guard it:** `cleanUrl` corpus cases shared with UC-01; a browser test that
  the clipboard holds the clean URL, on a site turned off too.
- **Metric that proves it:** [DR-04](metrics/DR-04.md), wrapped and copied links reach the real, clean target, resting on [DR-01](metrics/DR-01.md).
- **Grounded in:** the brief[^brief]; the reviews of 2025-10-20 and 2024-12-14[^reviews];
  [R6](DELIVERABLES.md).

### Considered and cut

| Considered | Why it is cut |
|---|---|
| A copy-only mode, automatic cleaning off everywhere, for the reviewer who liked "instead of being always-on"[^reviews] | Automatic cleaning is the brief's product[^brief], and the per-site switch answers breakage. P-04 is served by UC-06 working where cleaning is off. **For the owner:** say if this should be a use case after all. |
| Unwrapping t.co, lnkd.in, bit.ly | Needs a fetch, which is the tracking ([AP-03](#ap-03-someone-who-wants-server-side-shorteners-or-remote-rule-updates))[^plan]. |
| Remote rule updates | Breaks "nothing leaves my machine"; rules ship in releases[^plan]. |
| Removing case variants and percent-encoded names | DNR matches exact names only, and `cleanUrl` must agree with it, or the popup and the copy disagree with the address bar ([DQ-02](audit/data-quality.md)). |
| Pattern entries (`utm_*`, `oly_*`, `vero_*`, `pd_rd_*`) | `removeParams` removes exact names only; the `utm_` family is written out and the rest wait until sourced and tested ([DQ-01](audit/data-quality.md)). |
| A count on the toolbar badge | Firefox has no DNR badge counter ([ARCH-03](audit/architecture.md)); the popup's list already answers UC-03, and no review asks for a badge[^reviews]. The plan's cut order drops popup counts first anyway[^plan]. |
| Settings shared across Chrome and Firefox | No review asks for it; it would need either the vendor's sync, which is per browser, or a channel of the extension's own, which [R11](DELIVERABLES.md) forbids. |

## Traceability

| Use case | Personas | Moment | Requirements | Audit findings | Reviews[^reviews] |
|---|---|---|---|---|---|
| UC-01 | P-01, P-02 | A | R2, R3, R4, R14 | ARCH-06, DQ-01, DQ-04, PERF-01 | 2024-04-04, 2026-04-17 |
| UC-02 | P-01 | B | R5 | ARCH-04, SEC-01 | none |
| UC-03 | P-01, P-02 | C | R7, R8 | ARCH-03, ARCH-07, DQ-02, DQ-03 | 2026-04-17, 2025-11-26, 2025-09-30 |
| UC-04 | P-01, P-03 | D | R9 | CMP-05 | 2026-10-11 |
| UC-05 | P-03, P-01 | D | R10 | ARCH-01, ARCH-02, PERF-02, CMP-05 | 2026-10-11 |
| UC-06 | P-04, P-01 | E | R6 | ARCH-05, DQ-02, DQ-03 | 2025-10-20, 2024-12-14 |

Every secondary persona and anti-persona marks an edge of the trust boundary above: P-02 site access, P-03
settings storage, P-04 the explicit action, AP-01 the page against the content script, AP-02 the
page against the settings, AP-03 the extension's own network.

## The demo

There is no seeded data yet: the product's data is the rule list and the corpus, which Phase 2
writes[^plan]. Until then the demo is described against the audit's local server
([probes](audit/probes/index.md)), and this section is rewritten against the corpus once it exists.

1. Open `/a?utm_source=x&id=7` on the local server: the server sees `/a?id=7`, the address bar
   shows it (UC-01, as [ARCH-06](audit/architecture.md) already shows in Chromium).
2. Open the popup: it lists `utm_source` as removed on this tab (UC-03).
3. Click a `google.com/url?q=`-shaped wrapper on a local page: land on the target; a
   `javascript:` target on the same page stays as it was (UC-02, [SEC-01](audit/security.md)).
4. Right-click a tracked link: "Copy clean link" pastes the clean URL (UC-06).
5. Keep `t` on one host: `?t=90&utm_source=x` keeps `t` there and loses both on the other host
   (UC-05); turn the first host off: nothing is cleaned there, the other host still is (UC-04).
6. The same in Firefox, once Phase 6 finds a way to drive it[^plan].

[^brief]: [BRIEF.md](../BRIEF.md), the quoted brief.
[^plan]: [PLAN.md](PLAN.md).
[^deliverables]: [DELIVERABLES.md](DELIVERABLES.md).
[^audit]: [AUDIT.md](AUDIT.md).
[^reviews]: [URL Cleaner's reviews](research/url-cleaner-reviews.md).
[^owner-run]: The owner's instructions for this gate run, 2026-11-01.
