---
type: Store Listing
title: Plainlink store listing and privacy practices
description: The draft listing text for the Chrome Web Store, and the privacy practices tab field by field, each permission justified in the words the form asks for.
tags: [store]
status: draft
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-18T05:34:24Z }
sources:
  - id: reviews
    resource: ../research/url-cleaner-reviews.md
  - id: compliance
    resource: ../audit/compliance.md
  - id: manifest
    resource: ../../src/manifest.ts
---

# Listing

*Draft for the owner's wording (docs/PLAN.md, Phase 7, a creative call).*

**Name:** Plainlink

**Summary (132 characters at most):** Removes tracking from every link before it loads. Nothing
leaves your browser. (78 characters: the brand guide's Voice table, word for word, and the
manifest's `description`.)

**Description:**

Removes tracking from every link before it loads, so the address bar, your history and what you
share stay clean.

- Strips tracking parameters such as utm_source, fbclid and gclid before the request is sent.
- Skips redirect wrappers from Google, Facebook, Instagram, YouTube, LinkedIn, Reddit and more,
  straight to the real page. On X, t.co links go straight there too.
- Copies clean links from the right-click menu or with Alt+Shift+L, Amazon and AMP links included.
- Shows what it removed on each tab and whose tracker it was, so you can see it working.
- Shortens the page address to the site's name in reports to Google Analytics, Google Ads, Meta
  Pixel, Microsoft Advertising and Yandex Metrica, so an order number in it stays out of them.
- Asks first when you paste a password-reset, sign-in or sharing link into a public link scanner
  such as urlscan.io or VirusTotal, where others may find it.
- Marks links in reviews, "best of" lists and YouTube descriptions that pay the writer a
  commission, so you know who is paid for a pick. The link still works and the writer is still
  paid.
- Undoes the "Read more at" lines some pages add to what you copy.
- Lets a page that will not load without its tracker through by itself, in that tab only.
- Turns off for any site that breaks, or keeps just the one parameter that site needs.
- Works in English, Spanish, German and French.

Plainlink reads only the links you open, the links on a page, the page address in those trackers'
requests, text you copy, and text you paste into a link scanner, inside your browser. It has no
account, no analytics and no remote rules, and keeps its settings and counts in your browser's own
storage. Nothing leaves your browser.

# Stores

The Chrome zip goes to the Chrome Web Store. Firefox Add-ons and Microsoft Edge Add-ons wait until
after the Chrome release, on the branch `browsers/firefox-edge` (DV-20). The five screenshots,
the 440×280 promo tile and the 1400×560 marquee tile are in `store/` (`npm run store-images`),
in the family's shared frames (`scripts/store-frames.ts`, the same file in Plot Armor, No Sale and Stand-In)
and the brand guide's order: `screenshot-1-effect.png`, `screenshot-2-before-after.png`,
`screenshot-3-popup.png` (Paid Link: an invented review, `store/demo-review.html`, with its
commission links marked and the popup naming who pays), `screenshot-4-control.png`, `screenshot-5-privacy.png`. Text is set in
Inter from `store/fonts/` (SIL Open Font License). The tiles are full bleed in Plainlink's deep green; the marquee
adds "An extension by Nick Harder", the family's endorser line. The promo videos, from
`node scripts/make-promo-videos.ts`, tell one story in everyday words, for someone who has never
heard of a tracking tag: you click a link on Facebook, a tracking tag comes with it, Plainlink cuts
the tag off and you still get the same page. They end on the family's end card ("Takes tracking tags
off your links.", "Add to Chrome. It's free."): `store/promo-trailer.mp4` (30 seconds, 1920x1080,
music, for the listing's YouTube link; it also shows the popup, under "It works by itself."),
`store/promo-video.mp4` (15 seconds, 1280x720, music, for X and LinkedIn) and `store/promo-short.mp4`
(15 seconds, 1080x1920, for Shorts, Reels and TikTok), the last two starting from the link and its tag, in three lines. Sound is
optional: every point is on screen as a caption.

**Support URL:** `https://nickharder.github.io/plot-armor-site/support.html#plainlink`, the page the
popup's "Report a problem" opens.

**Privacy policy URL:** `https://nickharder.github.io/plot-armor-site/plainlink/privacy.html`, once
`store/privacy.html` is published there beside Plot Armor's (the same page, by hand; its facts are
this bundle's [privacy policy](privacy-policy.md)).

# Privacy practices tab

Each block below is the text for one field of the Chrome Web Store dashboard's "Privacy practices"
tab, ready to paste. Chrome shows no field for content scripts; the host permission's answer covers
the script that runs in every frame[^compliance].

**Single purpose:** Plainlink shows and removes what links carry about you: it strips tracking
parameters from web addresses before they load, skips redirect wrappers, copies clean links on
request, shortens the page address in some trackers' reports, asks before a private link goes into a
public link scanner, and marks links that pay the writer a commission (affiliate links), whose commission it
leaves in place.

**Host permission justification (`<all_urls>`, and the content script in all frames):** Tracking
parameters and redirect wrappers appear on links to any site, so the cleaning rules must apply to
every navigation; no shorter list of sites can know where a link will lead. The content script runs
on every page, including inside frames such as embedded posts and comment sections, because links
in those frames carry the same tracking. It reads the links: it replaces a redirect wrapper with its
real destination (on X, the one written in the link's own text), removes the link's ping beacon, and puts a small "Paid" mark after a link whose
address shows it pays the writer a commission. Where a page or a link would send the page's full
address to other sites, it limits that to the site's origin. It reads text only when the user copies
it: to clean the links in it when the user chooses "Copy with clean links", and to put back exactly
what was selected when the page adds a line or a link of its own to a copy. On seven public link
scanners only, a second script reads text the user pastes or drops, and asks before a link that works
like a password goes in. They read no other page text and send nothing anywhere. The
user can turn Plainlink off for any site from the popup.

**`declarativeNetRequestWithHostAccess`:** Removes tracking parameters inside Chrome's network
stack, before the request is sent, by redirecting to the same address without them. One more rule
replaces a page's `Referrer-Policy` header when it would send the page's full address to other sites.
A few more cut the page's address down to the site in reports to Google Analytics, Google Ads,
Meta Pixel, Microsoft Advertising and Yandex Metrica. When a site keeps putting its tracker back so the page cannot load, a rule for that one tab lets it
through until the tab is closed.
The rules ship inside the extension; it never reads page content to do this.

**`webRequest`:** Observes, without blocking or changing anything, the redirect Chrome makes when a
rule removes a parameter or shortens a page address, so the popup can show what was removed on the
current tab and in which trackers' reports an address was shortened. It
is read-only: Plainlink uses no blocking listener, and nothing observed leaves the browser.

**`contextMenus`:** Adds "Copy clean link" to the right-click menu for links, the page and selected
text.

**`storage`:** Keeps the user's settings (sites turned off, parameters kept or added, pause) and a
count of cleaned links in the browser, and, for the session, the per-tab lists of removed parameters
and of trackers whose reports were shortened.

**`offscreen`:** Chrome lets an extension write the clipboard from its background only through an
offscreen document; Plainlink opens one to copy a clean link the user asked for, and closes it a
second later.

**`clipboardWrite`:** Puts the clean link, or the selected text with clean links, on the clipboard
when the user chooses "Copy clean link" or presses its shortcut.

**Are you using remote code?** No. All code and rules ship inside the extension package.

**Data usage:** tick "Web browsing activity" (Chrome counts addresses handled on the device as
this)[^compliance] and "Website content" (its examples name hyperlinks and text, which the content
script reads as described above). Both are handled in the browser and never sent. Then certify all three: not sold to third parties, not used for purposes
unrelated to the single purpose, not used for creditworthiness or lending.

[^reviews]: [URL Cleaner's reviews](../research/url-cleaner-reviews.md), 2024-04-04.
[^compliance]: [Audit, compliance](../audit/compliance.md), CMP-03 and CMP-04.
