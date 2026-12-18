---
type: Store Listing
title: Plainlink store listing and privacy practices
description: The draft listing text for the Chrome Web Store, and the privacy practices tab field by field, each permission justified in the words the form asks for.
tags: [store]
status: draft
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-18T04:39:29Z }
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

**Summary (132 characters at most):** Removes tracking from links before they load: clean address
bar, skips redirect wrappers, copy clean links. Nothing leaves your browser.

**Description:**

Plainlink removes tracking parameters (utm_source, fbclid, gclid and others) from every link
you open, before the request leaves your browser, so the address bar, your history and what you
share stay clean. It is not a copy button you have to remember: it works on its own[^reviews].

- Skips redirect wrappers (Google, Facebook, Instagram, YouTube) and takes you straight to the
  real page.
- Right-click any link, or the page, or press Alt+Shift+C: "Copy clean link". Amazon product
  links come out as short `/dp/<id>` links, and AMP pages as the publisher's own.
- Stops link click beacons (`ping`), and tells other sites only which site you came from, never
  the full address.
- The popup shows what was removed on this tab, so you can see it working.
- A site broke? Turn Plainlink off for that site, or keep just the one parameter it needs.
- Add your own parameters to remove, and take your settings to another machine as a file.
- Test any link to see what would be removed, keep a running total, or pause everywhere.
- Copy selected text with every link in it cleaned.
- In English, Spanish, German and French.
- Nothing leaves your browser: no account, no analytics, no remote rules.

# Stores

The Chrome zip goes to the Chrome Web Store. Firefox Add-ons and Microsoft Edge Add-ons wait until
after the Chrome release, on the branch `browsers/firefox-edge` (DV-20). The five screenshots,
the 440×280 promo tile and the 1400×560 marquee tile are in `store/` (`npm run store-images`),
in the family's look: cream paper, Inter, Plainlink's green.

**Support URL:** `https://nickharder.github.io/plot-armor-site/support.html#plainlink`, the page the
popup's "Report a problem" opens.

**Privacy policy URL:** `https://nickharder.github.io/plot-armor-site/plainlink/privacy.html`, once
`store/privacy.html` is published there beside Plot Armor's (the same page, by hand; its facts are
this bundle's [privacy policy](privacy-policy.md)).

# Privacy practices tab

Each block below is the text for one field of the Chrome Web Store dashboard's "Privacy practices"
tab, ready to paste. Chrome shows no field for content scripts; the host permission's answer covers
the script that runs in every frame[^compliance].

**Single purpose:** Plainlink removes tracking from links: it strips tracking parameters from web
addresses before they load, skips redirect wrappers, and copies clean links on request.

**Host permission justification (`<all_urls>`, and the content script in all frames):** Tracking
parameters and redirect wrappers appear on links to any site, so the cleaning rules must apply to
every navigation; no shorter list of sites can know where a link will lead. The content script runs
on every page, including inside frames such as embedded posts and comment sections, because links
in those frames carry the same tracking. It reads only the links themselves: it replaces a redirect
wrapper with its real destination, removes the link's ping beacon, and limits the referrer to the
site's origin. It reads no page text and sends nothing anywhere. The user can turn Plainlink off for
any site from the popup.

**`declarativeNetRequestWithHostAccess`:** Removes tracking parameters inside Chrome's network
stack, before the request is sent, by redirecting to the same address without them. The rules ship
inside the extension; it never reads page content to do this.

**`webRequest`:** Observes, without blocking or changing anything, the redirect Chrome makes when a
rule removes a parameter, so the popup can show which parameters were removed on the current tab. It
is read-only: Plainlink uses no blocking listener, and nothing observed leaves the browser.

**`contextMenus`:** Adds "Copy clean link" to the right-click menu for links, the page and selected
text.

**`storage`:** Keeps the user's settings (sites turned off, parameters kept or added, pause) and a
count of cleaned links in the browser, and the per-tab list of removed parameters for the session.

**`offscreen`:** Chrome lets an extension write the clipboard from its background only through an
offscreen document; Plainlink opens one for a moment to copy a clean link the user asked for.

**`clipboardWrite`:** Puts the clean link, or the selected text with clean links, on the clipboard
when the user chooses "Copy clean link" or presses its shortcut.

**Are you using remote code?** No. All code and rules ship inside the extension package.

**Data usage:** tick "Web browsing activity" only (Chrome counts addresses handled on the device as
this)[^compliance]. Then certify all three: not sold to third parties, not used for purposes
unrelated to the single purpose, not used for creditworthiness or lending.

[^reviews]: [URL Cleaner's reviews](../research/url-cleaner-reviews.md), 2024-04-04.
[^compliance]: [Audit, compliance](../audit/compliance.md), CMP-03 and CMP-04.
