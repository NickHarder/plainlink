---
type: Policy
title: Plainlink privacy policy
description: The privacy policy both stores link to, saying what Plainlink handles, where, for how long, and that nothing is sent anywhere.
tags: [store, privacy]
status: draft
generated: { by: claude-code/claude-opus-5-5, at: 2026-12-18T04:39:29Z }
sources:
  - id: compliance
    resource: ../audit/compliance.md
  - id: architecture
    resource: ../ARCHITECTURE.md
  - id: no-network
    resource: ../../tests/no-network.test.ts
---

# Plainlink privacy policy

*Draft, for the owner's wording (docs/PLAN.md, Phase 7). The facts below are what the code does
today; the words are the owner's to set.*

**Plainlink sends nothing anywhere.** It has no server, no account, no analytics and no remote
rules. Every rule ships inside the extension, and a test fails the build if the extension's code
holds any way to reach the network[^no-network].

## What it handles, in your browser only

| What | Why | Where it stays | For how long |
|---|---|---|---|
| The addresses of pages you open | To remove tracking parameters before the request leaves the browser | In the browser, as it loads the page | Not kept |
| The site and the parameter names removed on each tab | To show you, in the popup, what was removed on this tab | The browser's session storage, on this computer | Until the tab or the browser closes, at most the last 20 per tab |
| A site that would not load without its tracker, and the tab it was open in | To let that page load | The browser's session rules, on this computer | Until the tab or the browser closes |
| The page address inside reports to Google Analytics, Google Ads, Meta Pixel, Microsoft Advertising and Yandex Metrica | To cut it down to the site's name before the request leaves the browser | In the browser, as the request is sent | Not kept |
| In which of those trackers' reports the address was shortened, on each tab | To show you, in the popup | The browser's session storage, on this computer | Until the tab or the browser closes |
| Text you paste or drop on a public link scanner, such as urlscan.io | To ask you first when it holds a link that works like a password | In the browser, as you paste it | Not kept |
| The sites you turned off, and the parameters you chose to keep on a site | To honour your choice | The browser's local storage, on this computer; not synced to an account | Until you change them or remove the extension |
| The parameter names you add to remove everywhere | To remove them | The browser's local storage, on this computer; not synced | Until you remove them or the extension |
| How many links were cleaned since you installed it, a single number | To show you the total in the popup | The browser's local storage, on this computer | Until you remove the extension |
| Whether cleaning is paused, whether the toolbar button shows a count and whether paid links are marked | To honour your choice | The browser's local storage, on this computer | Until you change them |
| A settings file you export | To move your settings to another machine | Wherever you save it; the extension never reads it again unless you import it | As long as you keep it |
| The links on a page you open | To skip redirect wrappers, drop click beacons and mark links that pay a commission | In the browser, as the page is shown | Not kept |
| Text you copy, on a page that adds its own line or link to it | To put back what you selected | Your clipboard | Until you copy something else |
| A link, the page, or text you select, that you choose to copy clean | To put the clean link on your clipboard | Your clipboard | Until you copy something else |

The Chrome Web Store counts web addresses as "web browsing activity" even when they are handled
only on the device[^compliance], so Plainlink declares it, with "website content" for the links and the copied or pasted text: handled in the browser, for the single
purpose above, never transmitted, never sold, never used for anything else.

## Who to contact

The support page, `https://nickharder.github.io/plot-armor-site/support.html#plainlink`, or the
developer contact on Plainlink's Chrome Web Store page.

## Where it is published

As `store/privacy.html`, the same facts in a page with no network loads, served beside Plot Armor's
at `https://nickharder.github.io/plot-armor-site/plainlink/privacy.html`; the listing links there.
Change the page and this policy together.

[^no-network]: [tests/no-network.test.ts](../../tests/no-network.test.ts), run by `make gate`.
[^compliance]: [Audit, compliance](../audit/compliance.md), CMP-03.
