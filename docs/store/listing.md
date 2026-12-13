---
type: Store Listing
title: Plainlink store listing and permission justifications
description: The draft listing text for the Chrome Web Store in plain words, and why each permission is needed, in the words the review forms ask for.
tags: [store]
status: draft
generated: { by: claude-code/2.1.346, at: 2026-12-13T03:41:37Z }
sources:
  - id: reviews
    resource: ../research/url-cleaner-reviews.md
  - id: compliance
    resource: ../audit/compliance.md
  - id: manifest
    resource: ../../src/manifest.ts
---

# Listing

*Draft for the owner's wording (docs/PLAN.md, Phase 7, a creative call). Rewritten in plain words
after the fresh-eyes review of 2026-12-13: one pitch everywhere, "tracking tags" rather than
"parameters", no claim to catch every kind of tracking, and Chrome's install warning answered
first[^reviews]. Copy only the text below the line into the store form; the notes above and the footnotes
stay here.*

---

**Name:** Plainlink

**Summary (132 characters at most):** Strips tracking tags from the links you open, copy and
share. Nothing leaves your device.

**Description:**

Links often carry hidden tracking tags (the part after the "?", such as utm_source or fbclid)
that tell websites who sent you and which ad you clicked. Plainlink strips the well-known ones
out before the page loads, so the links you open, copy and share are just the link.

Chrome will say Plainlink can "read and change all your data on all websites". It needs that
because any website can put tracking tags in its links. It only changes links and the addresses
you visit, on your device, and sends nothing anywhere.

Works on its own, with nothing to set up:

- Clean links as you browse: the address bar, your history and what you share stay clean.
- Skips the tracking detour Google, Facebook, Instagram and YouTube put in front of links.
- Copy a clean link: right-click a link, the page or selected text, or press Alt+Shift+C.
  Amazon product links come out short.

If a site breaks, click the Plainlink icon and turn it off for that site, or keep just the one
tag the site needs.

Also: see what was removed on each tab, test any link, add tags of your own, pause everywhere,
and move your settings to another computer as a file. Plainlink also stops sites from being told
which link you clicked, and shares only the name of the site you came from, never the full
address. In English, Spanish, German and French.

Nothing leaves your device: no account, no analytics, no remote rules. The source code is open.

# Stores

The Chrome zip goes to the Chrome Web Store. Firefox Add-ons and Microsoft Edge Add-ons wait until
after the Chrome release, on the branch `browsers/firefox-edge` (DV-20). Screenshots and the promo tile are in `store/`
(`npm run store-images`): five screenshots, in this order: what was removed, a link before and
after, turning a site off, Test a link, and the privacy promise.

# Permission justifications

| Permission | Why Plainlink needs it |
|---|---|
| Access to all sites (`<all_urls>`) | Tracking parameters (tags) and redirect wrappers appear on links to any site; the rules must apply to every navigation, and the content script must see wrapped links on any page. The narrowest set that does the job: no narrower list of sites can know where a link leads[^compliance] |
| `declarativeNetRequestWithHostAccess` | Removes the parameters inside the browser's network stack, before the request is sent, without reading page content |
| `webRequest` | Observes, without blocking or changing anything, the browser's own redirect, so the popup can list what was removed on the tab |
| `contextMenus` | Adds "Copy clean link" to the link menu |
| `storage` | Keeps the sites turned off and the parameters kept, on the device, and the per-tab list for the session |
| `offscreen` | The one way an extension writes the clipboard from its background: a hidden document holding the copy |
| `clipboardWrite` | Puts the clean link on the clipboard when the user asks for it |

**Remote code:** none. **Data collected:** none sent; web addresses handled on the device only, as
the privacy policy says.

[^reviews]: [URL Cleaner's reviews](../research/url-cleaner-reviews.md), 2024-04-04.
[^compliance]: [Audit, compliance](../audit/compliance.md), CMP-03 and CMP-04.
