---
type: Store Listing
title: Link Cleaner store listing and permission justifications
description: The draft listing text for the Chrome Web Store and Firefox Add-ons, and why each permission is needed, in the words the review forms ask for.
tags: [store]
status: draft
generated: { by: claude-code/2.1.318, at: 2026-11-04T06:35:56Z }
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

**Name:** Link Cleaner

**Summary (132 characters at most):** Removes tracking from links before they load: clean address
bar, skips redirect wrappers, copy clean links. Nothing leaves your device.

**Description:**

Link Cleaner removes tracking parameters (utm_source, fbclid, gclid and others) from every link
you open, before the request leaves your browser, so the address bar, your history and what you
share stay clean. It is not a copy button you have to remember: it works on its own[^reviews].

- Skips redirect wrappers (Google, Facebook, Instagram, YouTube) and takes you straight to the
  real page.
- Right-click any link, or the page, or press Alt+Shift+C: "Copy clean link". Amazon product
  links come out as short `/dp/<id>` links, and AMP pages as the publisher's own.
- Stops link click beacons (`ping`), and tells other sites only which site you came from, never
  the full address.
- The popup shows what was removed on this tab, so you can see it working.
- A site broke? Turn Link Cleaner off for that site, or keep just the one parameter it needs.
- Add your own parameters to remove, and take your settings to another machine as a file.
- Test any link to see what would be removed, keep a running total, or pause everywhere.
- Copy selected text with every link in it cleaned.
- In English, Spanish, German and French.
- Works in Firefox for Android too.
- Nothing leaves your device: no account, no analytics, no remote rules.

# Stores

The same Chrome zip goes to the Chrome Web Store and to Microsoft Edge Add-ons; the Firefox zip
and the source archive go to Firefox Add-ons. Screenshots and the promo tile are in `store/`
(`npm run store-images`).

# Permission justifications

| Permission | Why Link Cleaner needs it |
|---|---|
| Access to all sites (`<all_urls>`) | Tracking parameters and redirect wrappers appear on links to any site; the rules must apply to every navigation, and the content script must see wrapped links on any page. The narrowest set that does the job: no narrower list of sites can know where a link leads[^compliance] |
| `declarativeNetRequestWithHostAccess` | Removes the parameters inside the browser's network stack, before the request is sent, without reading page content |
| `webRequest` | Observes, without blocking or changing anything, the browser's own redirect, so the popup can list what was removed on the tab |
| `contextMenus` | Adds "Copy clean link" to the link menu |
| `storage` | Keeps the sites turned off and the parameters kept, on the device, and the per-tab list for the session |
| `offscreen` (Chrome only) | The one way an extension writes the clipboard from its background: a hidden document holding the copy |
| `clipboardWrite` | Puts the clean link on the clipboard when the user asks for it |

**Remote code:** none. **Data collected:** none sent; web addresses handled on the device only, as
the privacy policy says. **Firefox:** `data_collection_permissions` declares `none`.

[^reviews]: [URL Cleaner's reviews](../research/url-cleaner-reviews.md), 2024-04-04.
[^compliance]: [Audit, compliance](../audit/compliance.md), CMP-03 and CMP-04.
