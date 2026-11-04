---
type: Users
title: "Users: who Plainlink is for, the moments it serves and what it refuses"
description: The owner as the primary persona, five secondary users (three from URL Cleaner's reviews, the sharer and the power user) who mark the extension's trust boundaries, the pages and requests it refuses, the moments in a day of browsing and the twelve use cases that trace to them.
tags: [users, gate]
status: stable
generated: { by: claude-code/2.1.318, at: 2026-11-04T16:53:41Z }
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
  - id: owner-request
    resource: "The owner's request of 2026-11-02, as the launching agent passed it to this second run: add P-05, the sharer (copy the clean link of the current page, by a keyboard shortcut too, and Amazon product links shortened to /dp/ID), and P-06, the power user (their own parameters to remove, settings moved by export and import, possibly Firefox for Android), with a use case for each new capability; shortener unwrapping and pixel or cookie blocking stay out"
verified:
  - { by: human:nickharder, at: 2026-11-01T20:50:13Z }
  - { by: human:nickharder, at: 2026-11-01T21:10:15Z }
approved_sha256: dbd2c22941bcca607f241d14127041a9777bf6fffde70f9bc1a5dafc73ba41d4
---

# Users: who Plainlink is for

**How to read this draft.** Every field below is filled. A field that the brief, the plan, the audit
or URL Cleaner's reviews[^reviews] answer cites them. A field that none of them answers carries
**Assumption:**, a conservative guess grounded in the reviews, for the owner to confirm or correct
at their review after the architecture gate[^owner-run]. No number appears without a source:
where a count would have to be guessed, the field says so and says what the design assumes instead.

**Second run, 2026-11-02.** P-05, P-06, the moments F to K and UC-07 to UC-12 were added at the
owner's request[^owner-request]; the earlier ids are unchanged. Where the reviews[^reviews] or the
audit[^audit] answer a field of theirs, it cites them; otherwise it carries **Assumption:**, from
the owner's request of 2026-11-02, for the owner to confirm. None of the six is built yet.

## The setting

- **What the product is:** a Manifest V3 extension for Chrome (Firefox after the first release, DV-20 in [the architecture](ARCHITECTURE.md)) that cleans tracking
  parameters from every navigation before the request leaves the browser, skips redirect wrappers,
  offers "Copy clean link", and shows in a popup what it removed on this tab, with a per-site off
  switch and a per-site kept parameter[^brief][^plan]. Asked for on 2026-11-02 and not built:
  the user's own parameters, Amazon product links cut to `/dp/<id>`, Google AMP pages skipped to
  the publisher, the clean link of the current page (by a shortcut too), settings exported to a
  file and imported, and Firefox for Android[^owner-request].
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
| Name and role | The project's owner, using Plainlink for themself first[^owner-run]. |
| Account they sign in with | None to Plainlink: it has no account[^brief]. Their browser profile may be signed in to Google or Mozilla sync; that matters only if settings live in `storage.sync` ([CMP-05](audit/compliance.md)). |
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

The five secondary personas are store users, real once the extension is published
([R16, R17](DELIVERABLES.md)). P-02 to P-04 are drawn from URL Cleaner's reviews[^reviews]; P-05 and
P-06 are the owner's, of 2026-11-02[^owner-request]. Each marks one edge of the trust boundary below.

### The trust boundary, in the system's own terms

There are no accounts and no roles[^brief]. What can act, and on what:

| Actor | Runs as | May | May not |
|---|---|---|---|
| The user | The browser's own UI: the toolbar popup, the context menu, a keyboard shortcut, the extension's settings in the browser | Turn cleaning off for a site; keep a named parameter on a site; add a name of their own to remove (UC-07); copy a clean link, of a link or of the page they are on (UC-06, UC-10); export their settings to a file and import one (UC-11); grant or withhold site access; allow or not in private windows | Nothing is closed to them: it is their extension |
| The extension's own pages and background | The extension's origin (`chrome-extension://…`, `moz-extension://…`), with `declarativeNetRequestWithHostAccess`, `<all_urls>` and, per slice, `contextMenus`, `storage`, `offscreen`, `clipboardWrite` and the passive `webRequest` listener ([SEC-02](audit/security.md), [ARCH-03](audit/architecture.md), [ARCH-05](audit/architecture.md)); the architecture settles the list | Write the redirect and allow rules; keep the per-tab list and the user's site settings in extension storage | Make a network request of its own ([R11](DELIVERABLES.md)) |
| The content script | An isolated world inside each page | Read and rewrite the page's `<a href>` for known wrappers; tell the background what it unwrapped | Take orders from the page; set an `href` to anything but `http:` or `https:` ([SEC-01](audit/security.md)) |
| A web page or site | Its own origin, untrusted | Be cleaned | Change a setting, read the per-tab list, exempt itself, or have a crafted link turned into script |
| A settings file being imported | Data the user chose, untrusted until read: it may have come from someone else (**Assumption:** from the owner's request of 2026-11-02; UC-11) | Replace or add to the user's settings, once the user has seen what it changes and confirmed | Carry anything but the known setting fields; turn cleaning off everywhere, or keep a name on every site, without the user seeing it; make the extension fetch anything |

Two platform edges the user controls, both outside the extension's code: **site access** (a user
who limits it to some sites stops cleaning elsewhere, silently, [ARCH-07](audit/architecture.md)),
and **private windows** (**Assumption:** both browsers keep an extension out of private windows
until the user allows it; not probed in the audit, the architecture to confirm).

### P-02: The store user who left another cleaner because it "didn't work"

| Field | |
|---|---|
| Name and role | Someone who installs from a store after a cleaner failed them: URL Cleaner's reviews of 2026-04-17 ("fails to get rid of UTM"), 2025-11-26 ("Doesnot work") and 2025-09-30 ("Didn't work"), which 10 of 11 found helpful, and 2024-04-04 ("still garbage in the address bar"), 13 of 15[^reviews]. |
| Account they sign in with | None to Plainlink; a Google or Mozilla account to install from the store. |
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
| Account they sign in with | None to Plainlink; their browser profile may sync settings ([CMP-05](audit/compliance.md)). |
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
| Account they sign in with | None to Plainlink. |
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

### P-05: The sharer, who mostly copies links to send them

| Field | |
|---|---|
| Name and role | Someone who opens fewer links than they send: articles, products and videos, copied into chat, mail and posts. Approved by the owner on 2026-11-02[^owner-request]. Close to P-04, whose reviewers liked a one-click clean copy (2025-10-20, 2024-12-14)[^reviews], but what they share is most often the page they are on, not a link on it. |
| Account they sign in with | None to Plainlink; a Google or Mozilla account to install from the store. |
| Setting | **Assumption:** one person, a laptop, Chrome or Firefox, a chat app and webmail open all day; the keyboard under their hands. |
| Volume | Not known; no store user has been counted. **Assumption:** ten or more shared links a day, which is why one shortcut matters more than one menu. |
| A full day, by the clock | **Assumption:** 09:40, reading an article, copies its link into the team chat; 13:10, on an Amazon product page reached from a search, sends the product to a partner; 17:30, a news result opened as Google's AMP copy, shares the newspaper's own link; 22:00, sends a video to a friend. |
| Tools and screens, in order | The page → the address bar (click, select, copy) → today, deleting the query by hand, and on Amazon the product's name and `/ref=…` in the path too → the chat or mail app → paste. |
| What they type and read | They type the shortcut and the message around the link; they read the pasted link before they send it. |
| Interruptions and environment | Mid-conversation, hands on the keyboard: reaching for the mouse and a menu is the interruption. |
| Trust posture | Trusts what they can read in the pasted text. **Assumption:** a long Amazon link full of `ref=`, `keywords=` and `qid=` reads as tracking even after its query is cleaned, and they will not send it. |
| Tolerances | Latency: **Assumption:** done before they switch to the other app, as UC-06. The copied link opens the same page, and on Amazon the same product and variant, as the one they had open. Never acceptable: a link to another product or page; a shortcut that silently did nothing, so that the old clipboard is pasted. |
| Must never be shown | A permission prompt at the moment of copying (as P-04); a copy that was not of the tab they acted on. |
| Authorization scope | The user scope. This persona marks the **gesture on the current tab** edge: the extension reads the URL of the tab the user acts on and writes the clipboard only on their click or shortcut; on a page the extension may not act on, such as the browser's own pages and the stores (**Assumption:** the architecture to confirm), it says so and leaves the clipboard alone. |
| Success | One shortcut puts the clean, shortest link of the page they are on on the clipboard, an Amazon product as `/dp/<id>`. |

### P-06: The power user, who tunes the list and uses several machines

| Field | |
|---|---|
| Name and role | Someone who tunes their tools: adds the names the built-in list lacks, keeps the same setup on more than one machine, and may browse on Firefox for Android. Approved by the owner on 2026-11-02[^owner-request]. The reviewer of 2026-04-17, who saw a tracker survive and could only move to another extension, is this user without the means to fix it[^reviews]. |
| Account they sign in with | None to Plainlink. Their browser profiles may be signed in to Google or Mozilla sync, but Plainlink keeps settings in `storage.local` (`DV-11` in [ARCHITECTURE.md](ARCHITECTURE.md)), so sync does not carry them. |
| Setting | **Assumption:** two or three computers (home and work), Chrome and Firefox, and an Android phone with Firefox. |
| Volume | Not known. **Assumption:** a handful of names of their own, changed a few times a year; a new machine or a reinstall once or twice a year. |
| A full day, by the clock | **Assumption:** 08:00, on the phone in Firefox for Android, opens a newsletter link; 11:30, at work, sees a name the list lacks survive in the address bar and adds it; 19:00, sets up a new laptop and imports the file exported earlier. |
| Tools and screens, in order | The address bar → the toolbar popup → the extension's settings page (their own names; export and import) → the file system (save the file, carry it on their own drive or cloud) → the new machine's settings page. |
| What they type and read | They type parameter names exactly; they read the list of their own names apart from the built-in ones, and what an import will change. |
| Interruptions and environment | Settings in deliberate sittings at a desk; on the phone, standing, one hand. |
| Trust posture | Checks before trusting: wants to see their own names as theirs, and what an import changes before it changes it. "Not available here" is acceptable when the popup says why, as on Android. |
| Tolerances | An added name is removed everywhere from the next navigation, by its exact name ([DQ-01](audit/data-quality.md)); an import loses nothing and adds nothing it did not show. Never acceptable: an import that silently drops or alters a setting; a feature shown on Android that does not work there. |
| Must never be shown | Their own names mixed into the built-in list where they cannot tell or remove them; "settings imported" with no list of what changed. |
| Authorization scope | The user scope. This persona marks the **imported file** edge ([the trust boundary](#the-trust-boundary-in-the-systems-own-terms), "A settings file being imported") and the **dynamic rule cap**: their names and the kept parameters share the 5,000 dynamic redirect rules ([PERF-02](audit/performance.md)); **Assumption:** the architecture sets a cap per user below it. |
| Success | A name they add is gone from every link from then on, and their whole setup reaches a new machine, or the phone, from one file. |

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
| F. The page share (P-05) | **Assumption:** 09:40 | Reading an article worth sending | "Copy this page's link without the junk, without the mouse" | The address bar: click, copy, delete the query by hand; or URL Cleaner's one click[^reviews] | A second or two, mid-conversation | Paste it into the chat |
| G. The Amazon share (P-05, P-01) | **Assumption:** 13:10 | Opened a product from Amazon's search results | "Just give me the product link" | The address bar: delete the product's name, `/ref=…` and the query by hand, or send the long link | A few seconds | Paste it to the person who asked |
| H. The AMP result (P-01, P-05, P-06) | **Assumption:** 17:30 | Tapped a news result in a search | "Why am I on Google's copy and not the paper's site?" | The AMP page's header link to the publisher, if they find it; most read on where they landed | None: they have already landed | Read the publisher's page; share its link, not Google's |
| I. The leftover tracker (P-06) | **Assumption:** 11:30 | Opened a link; the address bar still shows a name not on the list | "How do I get rid of this one too?" | Nothing: wait for a release, or move to another extension, as the reviewer of 2026-04-17 did[^reviews] | Under a minute | Add the name and reload |
| J. The new machine (P-06) | **Assumption:** 19:00 | Installed the extension on a new laptop | "Where are my settings?" | Their memory: redo each site switch and kept name by hand | Ten minutes, a deliberate sitting | Import the file, read what it changes, confirm |
| K. On the phone (P-06) | **Assumption:** 08:00 | On the bus, a newsletter link opens in Firefox for Android | "Is it cleaning on my phone too?" | Nothing: Chrome for Android runs no extensions | A glance | Read on, or stop trusting the phone |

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
  Plainlink keeps it and makes it agree with the address bar, and it works where automatic
  cleaning is off. Without an extension: copy, then edit by hand.
- **Refusals:** a link that is not `http:` or `https:` is copied as it is, or not offered
  (**Assumption:** the architecture chooses).
- **Turns or chained tools:** none for the user; inside, menu → `cleanUrl` → clipboard.
- **Eval categories that guard it:** `cleanUrl` corpus cases shared with UC-01; a browser test that
  the clipboard holds the clean URL, on a site turned off too.
- **Metric that proves it:** [DR-04](metrics/DR-04.md), wrapped and copied links reach the real, clean target, resting on [DR-01](metrics/DR-01.md).
- **Grounded in:** the brief[^brief]; the reviews of 2025-10-20 and 2024-12-14[^reviews];
  [R6](DELIVERABLES.md).

### UC-07: Remove a parameter of my own

- **Moment:** I.
- **Questions:** "How do I get rid of this one too?"; "Remove `ck_subscriber_id` everywhere."
- **Data it needs, and where it lives:** the name, typed, or (**Assumption:**) picked in the popup
  from the names of this tab's URL that were not removed; the user's names, in extension storage
  (`storage.local`, `DV-11`); a dynamic redirect rule that carries them, which shares the 5,000 cap
  ([PERF-02](audit/performance.md)) and must carry the whole list for a kept name to stick
  ([ARCH-01, ARCH-02](audit/architecture.md)); `cleanUrl` reads the same names, or the popup and the
  copy disagree with the address bar ([DQ-02](audit/data-quality.md)).
- **Required latency:** removed from the next navigation; **Assumption:** the popup offers to reload
  the tab, as for UC-04.
- **What a wrong answer costs, and to whom:** a name not removed leaves the tracker, and the user
  leaves, as the reviewer of 2026-04-17 did[^reviews]; a functional name the user adds breaks pages
  for them alone, so they must see it as theirs and be able to remove it; a name matched as a
  prefix would break pages they never meant.
- **Why this and not what they have:** today they wait for a release of the built-in list, or move
  to another extension; URL Cleaner's reviews show no way to add a name[^reviews]; turning the site
  off (UC-04) removes nothing.
- **Refusals:** exact names only, no patterns or prefixes ([DQ-01](audit/data-quality.md)); an empty
  name, or (**Assumption:**) one with `=`, `&`, `#` or white space; a name already on the built-in
  list is said to be there, not added twice; a page cannot add one
  ([AP-02](#ap-02-a-site-that-wants-its-tracking-to-survive-or-to-exempt-itself)); past the cap, it
  refuses and says the count. A name kept on a site (UC-05) stays kept there.
- **Turns or chained tools:** two steps for the user, see the name and add it; no chained tools.
- **Eval categories that guard it:** rule-builder unit tests with user names (removed on every host,
  kept where a site keeps it); parity of `cleanUrl` with the server for user names; a browser test
  that an added name is gone from the next navigation on two hosts and back once removed.
- **Metric that proves it:** none yet. [DR-01](metrics/DR-01.md) (parity) and
  [DR-03](metrics/DR-03.md) (site settings) are the nearest, but neither's `proves` names it; the
  next `define-key-metrics` run decides.
- **Grounded in:** the review of 2026-04-17, for what a name left behind costs[^reviews];
  **Assumption:** the capability itself, from the owner's request of 2026-11-02[^owner-request].

### UC-08: Clean an Amazon product link down to the product

- **Moment:** G.
- **Questions:** "Just give me the product link"; "Why is this Amazon link three lines long?"
- **Data it needs, and where it lives:** the URL. Amazon puts tracking in the path
  (`/<product-name>/dp/<id>/ref=<…>?<query>`); `removeParams` removes query names only
  ([DQ-01](audit/data-quality.md)), so the per-host `ref_` entry never reaches the `/ref=` path
  segment. The product id and the Amazon hosts are bundled. **Assumption:** in the copied link
  (UC-06, UC-10) and in the address bar, through a regular-expression redirect, which the audit
  shows works where the target is not percent-encoded ([ARCH-04](audit/architecture.md)) and which
  uses the 1,000 regex cap ([PERF-02](audit/performance.md)); which Amazon country domains, beyond
  amazon.com, is the owner's to settle.
- **Required latency:** as UC-01 in the address bar; as UC-10 for a copy.
- **What a wrong answer costs, and to whom:** a short link to another product, or another size or
  colour, reaches the person it was sent to, who may buy the wrong thing; a misread product id gives
  a dead link and costs P-05's trust.
- **Why this and not what they have:** deleting the name and `/ref=…` by hand, or sending the long
  link; **Assumption:** Amazon's own Share button gives an `a.co` or `amzn.to` short link, a
  redirect the recipient's click goes through, which is [AP-03](#ap-03-someone-who-wants-server-side-shorteners-or-remote-rule-updates)'s
  concern. Query cleaning alone leaves the path.
- **Refusals:** the path is rewritten only on a product page whose id parses (**Assumption:** ten
  capital letters and digits; the architecture to verify), and every other Amazon page, search,
  cart, account, is left to the query cleaning. This is the one place the product rewrites a path
  rather than removing names, a departure from UC-01's "only names" ([DQ-04](audit/data-quality.md));
  **Assumption:** the architecture records it in its deviation register. A query name that selects
  a variant is kept (**Assumption:** `th` and `psc`; the architecture checks whether the id alone
  already names the variant). No fetch, so a shortened Amazon link stays unresolved.
- **Turns or chained tools:** none.
- **Eval categories that guard it:** tracked corpus cases, Amazon product paths to `/dp/<id>`;
  must-not-touch cases, Amazon pages that are not product pages and a variant link that keeps its
  variant; the parity browser test.
- **Metric that proves it:** none yet. Its cases would land under [NS-01](metrics/NS-01.md) and
  [GR-01](metrics/GR-01.md), whose `proves` lists do not name it; the next `define-key-metrics` run
  decides.
- **Grounded in:** **Assumption:** the owner's request of 2026-11-02[^owner-request]; the brief
  lists Amazon's `ref_` and `pd_rd_*` as per-host names[^brief]; no review mentions Amazon[^reviews].

### UC-09: Skip a Google AMP page to the publisher

- **Moment:** H.
- **Questions:** "Why am I on Google's copy and not the paper's site?"; "Take me to the publisher."
- **Data it needs, and where it lives:** the URL. `https://www.google.com/amp/s/<host>/<path>`
  carries the publisher's address in its path, unencoded, so no fetch is needed, unlike the
  shorteners of AP-03. **Assumption:** the AMP cache form
  `<host>.cdn.ampproject.org/c/s/<host>/<path>` too, the architecture to decide; either as a
  regular-expression redirect ([ARCH-04](audit/architecture.md)) or in the content script, as the
  wrappers of UC-02 are.
- **Required latency:** as UC-02, before the page loads.
- **What a wrong answer costs, and to whom:** a crafted `/amp/s/` path that lands on a host other
  than the one it names; a broken path, a dead page; both cost the user their landing and their
  trust.
- **Why this and not what they have:** today, the AMP page's header link to the publisher, if they
  find it, or nothing; URL Cleaner's reviews mention no unwrapping[^reviews].
- **Refusals:** the target must parse as a host and the result as `https:`; anything else is left as
  it was ([SEC-01](audit/security.md), [AP-01](#ap-01-a-web-page-that-crafts-links-to-abuse-the-unwrapper));
  a publisher's own AMP page on its own host (`/amp/` on their site) is the publisher's and is left
  alone; no fetch.
- **Turns or chained tools:** none; parse, check, clean, redirect, in one step.
- **Eval categories that guard it:** unwrap unit cases for each AMP form, with the refusals; a
  must-not-touch case for a publisher's own `/amp/` URL; a browser test that an AMP URL lands on the
  publisher's clean URL.
- **Metric that proves it:** none yet. [DR-04](metrics/DR-04.md), wrapped links that reach their
  clean target, is its natural home, but its `proves` names UC-02 and UC-06 only; the next
  `define-key-metrics` run decides.
- **Grounded in:** **Assumption:** the owner's request of 2026-11-02[^owner-request]; the brief's
  redirect wrappers ([R5](DELIVERABLES.md)) are the nearest requirement.

### UC-10: Copy the clean link of the page I am on, by a shortcut too

- **Moment:** F, and G for Amazon.
- **Questions:** "Copy this page's link without the junk"; "Without reaching for the mouse."
- **Data it needs, and where it lives:** the active tab's URL, readable with the host access the
  extension already holds (**Assumption:** the architecture checks whether `activeTab` would do);
  `cleanUrl`, the wrapper list and UC-08's Amazon form, bundled; a popup button and a page
  context-menu item; a keyboard shortcut through the manifest's `commands` key (**Assumption:** not
  audited; the default key, and whether it clashes with the browser's own, are the architecture's
  and the owner's); the clipboard through the offscreen document in Chrome and the event page in
  Firefox ([ARCH-05](audit/architecture.md)).
- **Required latency:** **Assumption:** done before they switch to the other app, as UC-06.
- **What a wrong answer costs, and to whom:** a link of another tab, or one still tracking, reaches
  the person it is sent to; a shortcut that did nothing leaves the old clipboard to be pasted, worse
  than an error. **Assumption:** the copy is confirmed where the user can see it; the architecture
  chooses how.
- **Why this and not what they have:** today, click the address bar, copy, delete by hand. The
  address bar is often clean already, but not where the site is off (UC-04), not for a kept name,
  and not for Amazon's path (UC-08); UC-06 needs a link to right-click, and the page they are on is
  not one. URL Cleaner's reviewers valued the one-click copy[^reviews].
- **Refusals:** on a page the extension may not act on (**Assumption:** the browser's own pages and
  the stores), it says so and leaves the clipboard alone; a URL that is not `http:` or `https:` is
  not copied. It works where automatic cleaning is off for the site, as UC-06 does.
- **Turns or chained tools:** none for the user; inside, command → tab URL → `cleanUrl` →
  clipboard.
- **Eval categories that guard it:** the `cleanUrl` corpus shared with UC-01; a browser test that
  the popup button and the command's handler put the current tab's clean URL on the clipboard, on a
  site turned off too; **Assumption:** the key itself is pressed by hand, as the browser menu is for
  UC-06 ([R6](DELIVERABLES.md)).
- **Metric that proves it:** none yet. [DR-04](metrics/DR-04.md) covers the copy of a clicked link
  and its `proves` does not name UC-10; the next `define-key-metrics` run decides.
- **Grounded in:** the reviews of 2025-10-20 and 2024-12-14, for the one-click copy[^reviews];
  **Assumption:** the current page and the shortcut, from the owner's request of
  2026-11-02[^owner-request].

### UC-11: Move my settings to another machine

- **Moment:** J.
- **Questions:** "Where are my settings?"; "Put my settings on my new laptop."
- **Data it needs, and where it lives:** everything the user set, the sites turned off (UC-04), the
  kept names (UC-05) and their own names (UC-07), in `storage.local` (`DV-11`), which the vendor's
  sync does not carry; written to a file the user saves, and read from a file they choose.
  **Assumption:** a JSON file with a format version, saved from the extension's settings page with
  no new permission; the architecture to confirm.
- **Required latency:** a deliberate act; **Assumption:** seconds.
- **What a wrong answer costs, and to whom:** an import that drops a kept name breaks P-03's site
  again; one that drops a site switch breaks that site. A file from someone else, shared on a forum,
  could turn cleaning off everywhere or keep a tracker on every site, which costs the user the
  product's point without their seeing it. The file lists sites they visit: browsing information
  ([CMP-03](audit/compliance.md), [CMP-05](audit/compliance.md)) that sits where they put it.
- **Why this and not what they have:** redoing every setting by hand; `storage.sync` would carry
  them but sends them to the vendor, the reason `DV-11` keeps them local, and it does not cross
  from Chrome to Firefox. A file crosses browsers and machines, and the extension still sends
  nothing ([R11](DELIVERABLES.md)).
- **Refusals:** a file that does not parse, has an unknown version or an unknown field is refused
  whole and nothing changes; before applying, it shows what it adds and removes, and applies only
  when the user confirms; its names are held to UC-07's rules and its count to the cap; no network
  and no cloud of the extension's own.
- **Turns or chained tools:** two steps on each machine: export; then import, read the changes,
  confirm. No chained tools.
- **Eval categories that guard it:** a round-trip unit test (export, then import, gives the same
  settings, in both builds); refusal cases, malformed, unknown version, unknown field, past the cap,
  a name UC-07 refuses; the no-network scan over the build that exports.
- **Metric that proves it:** none yet. [GR-03](metrics/GR-03.md) guards that nothing leaves the
  machine, but its `proves` does not name UC-11; the next `define-key-metrics` run decides.
- **Grounded in:** **Assumption:** the owner's request of 2026-11-02[^owner-request]; it answers in
  part the cut row "Settings shared across Chrome and Firefox" below, without the vendor's sync.

### UC-12: Use it on Firefox for Android

- **Deferred (owner, 2026-11-04):** the first release is Chrome only; this use case waits on the
  branch `browsers/firefox-edge` until after it ([DV-20](ARCHITECTURE.md)).
- **Moment:** K.
- **Questions:** "Is it cleaning on my phone too?"
- **Data it needs, and where it lives:** the same bundled rule data, in Firefox for Android's
  `declarativeNetRequest`. Known: `web-ext lint` warns about Firefox for Android 140 for the current
  build (`docs/log.md`, Phase 6). **Assumption:** not audited: Firefox for Android has no context
  menus and no keyboard shortcuts and opens the popup from its own menu, so UC-06's right-click and
  UC-10's shortcut do not exist there and the popup's button is the way to copy; the manifest must
  declare Android to be offered there; the architecture to verify each.
- **Required latency:** as UC-01.
- **What a wrong answer costs, and to whom:** a listing offered on Android where cleaning does not
  run is P-02's "doesn't work" again, on the phone[^reviews]; a popup that offers what Android lacks
  costs P-06's trust.
- **Why this and not what they have:** Chrome for Android runs no extensions, so on the phone the
  alternative is nothing; the reviews of URL Cleaner are of its Chrome Web Store listing[^reviews].
- **Refusals:** what Android cannot do, the popup does not offer; not offered for Android until the
  corpus has run there. Chrome for Android is out: it has no extensions.
- **Turns or chained tools:** none.
- **Eval categories that guard it:** the tracked and must-not-touch corpus in Firefox for Android;
  **Assumption:** how it is driven (an emulator, a device, `web-ext run` with an Android target) is
  the owner's call, as `DV-15` was for desktop Firefox; a manifest test for the Android declaration.
- **Metric that proves it:** none yet. [NS-01](metrics/NS-01.md) is measured in Chromium only; the
  next `define-key-metrics` run decides.
- **Grounded in:** [R15](DELIVERABLES.md), Firefox as well as Chrome; **Assumption:** Android itself,
  from the owner's request of 2026-11-02[^owner-request].

### Considered and cut

| Considered | Why it is cut |
|---|---|
| A copy-only mode, automatic cleaning off everywhere, for the reviewer who liked "instead of being always-on"[^reviews] | Automatic cleaning is the brief's product[^brief], and the per-site switch answers breakage. P-04 is served by UC-06 working where cleaning is off. **For the owner:** say if this should be a use case after all. |
| Unwrapping t.co, lnkd.in, bit.ly | Needs a fetch, which is the tracking ([AP-03](#ap-03-someone-who-wants-server-side-shorteners-or-remote-rule-updates))[^plan]. |
| Remote rule updates | Breaks "nothing leaves my machine"; rules ship in releases[^plan]. |
| Removing case variants and percent-encoded names | DNR matches exact names only, and `cleanUrl` must agree with it, or the popup and the copy disagree with the address bar ([DQ-02](audit/data-quality.md)). |
| Pattern entries (`utm_*`, `oly_*`, `vero_*`, `pd_rd_*`) | `removeParams` removes exact names only; the `utm_` family is written out and the rest wait until sourced and tested ([DQ-01](audit/data-quality.md)). |
| A count on the toolbar badge | Firefox has no DNR badge counter ([ARCH-03](audit/architecture.md)); the popup's list already answers UC-03, and no review asks for a badge[^reviews]. The plan's cut order drops popup counts first anyway[^plan]. |
| Settings shared across Chrome and Firefox, kept in step on their own | No review asks for it; it would need either the vendor's sync, which is per browser, or a channel of the extension's own, which [R11](DELIVERABLES.md) forbids. The owner's request of 2026-11-02 is met instead by a file the user exports and imports (UC-11), which sends nothing[^owner-request]. |
| Blocking tracking pixels and cookies | Another product, a content blocker: Plainlink changes links and blocks no request. The owner kept it out on 2026-11-02[^owner-request]. |
| Resolving `a.co`, `amzn.to` and other short links | Needs a fetch, which is the tracking ([AP-03](#ap-03-someone-who-wants-server-side-shorteners-or-remote-rule-updates)); UC-08 cleans only a full Amazon address, and the owner kept shortener unwrapping out on 2026-11-02[^owner-request]. |
| Patterns in the user's own names (`ck_*`) | `removeParams` takes exact names only ([DQ-01](audit/data-quality.md)), and `cleanUrl` must agree with it; UC-07 takes exact names. |
| Chrome for Android | It runs no extensions; UC-12 is Firefox for Android only. |

## Traceability

| Use case | Personas | Moment | Requirements | Audit findings | Reviews[^reviews] |
|---|---|---|---|---|---|
| UC-01 | P-01, P-02 | A | R2, R3, R4, R14 | ARCH-06, DQ-01, DQ-04, PERF-01 | 2024-04-04, 2026-04-17 |
| UC-02 | P-01 | B | R5 | ARCH-04, SEC-01 | none |
| UC-03 | P-01, P-02 | C | R7, R8 | ARCH-03, ARCH-07, DQ-02, DQ-03 | 2026-04-17, 2025-11-26, 2025-09-30 |
| UC-04 | P-01, P-03 | D | R9 | CMP-05 | 2026-10-11 |
| UC-05 | P-03, P-01 | D | R10 | ARCH-01, ARCH-02, PERF-02, CMP-05 | 2026-10-11 |
| UC-06 | P-04, P-01 | E | R6 | ARCH-05, DQ-02, DQ-03 | 2025-10-20, 2024-12-14 |
| UC-07 | P-06 | I | none yet: the owner's request of 2026-11-02 | ARCH-01, ARCH-02, DQ-01, DQ-02, PERF-02 | 2026-04-17 |
| UC-08 | P-05, P-01 | G | none yet: the owner's request of 2026-11-02 | ARCH-04, DQ-01, DQ-04, PERF-02 | none |
| UC-09 | P-05, P-01, P-06 | H | none yet: the owner's request of 2026-11-02; R5 the nearest | ARCH-04, SEC-01 | none |
| UC-10 | P-05, P-04 | F, G | none yet: the owner's request of 2026-11-02; R6 the nearest | ARCH-05, DQ-02 | 2025-10-20, 2024-12-14 |
| UC-11 | P-06, P-03 | J | none yet: the owner's request of 2026-11-02; R11 bounds it | CMP-03, CMP-05, PERF-02 | none |
| UC-12 | P-06 | K | none yet: the owner's request of 2026-11-02; R15 the nearest | ARCH-03 | none |

Every secondary persona and anti-persona marks an edge of the trust boundary above: P-02 site access, P-03
settings storage, P-04 the explicit action, P-05 the gesture on the current tab, P-06 the imported
file and the dynamic rule cap, AP-01 the page against the content script, AP-02 the page against the
settings, AP-03 the extension's own network.

The requirements column holds no new row for UC-07 to UC-12: `docs/DELIVERABLES.md` and
`docs/PLAN.md` gain them when the owner approves this draft.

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

Once UC-07 to UC-12 are built (none is yet), the demo goes on:

7. Add `ck_subscriber_id` in the settings: `/a?ck_subscriber_id=1&id=7` lands as `/a?id=7` on two
   hosts (UC-07).
8. Open an Amazon product URL, `/<product-name>/dp/<id>/ref=<…>?<query>`, on a local host standing
   for amazon.com: it lands as `/dp/<id>` (UC-08).
9. Open a `google.com/amp/s/<host>/<path>`-shaped URL: land on the publisher's clean URL; a crafted
   one stays as it was (UC-09).
10. On a site turned off, with a tracked URL in the address bar, press the shortcut: the clipboard
    holds the clean URL (UC-10).
11. Export the settings, clear them, import the file: the import lists every change, and after
    confirming, steps 5 and 7 behave as before (UC-11).
12. Steps 1 and 7 in Firefox for Android, once the owner settles how it is driven (UC-12).

[^brief]: [BRIEF.md](../BRIEF.md), the quoted brief.
[^plan]: [PLAN.md](PLAN.md).
[^deliverables]: [DELIVERABLES.md](DELIVERABLES.md).
[^audit]: [AUDIT.md](AUDIT.md).
[^reviews]: [URL Cleaner's reviews](research/url-cleaner-reviews.md).
[^owner-run]: The owner's instructions for this gate run, 2026-11-01.
