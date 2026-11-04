---
type: Policy
title: Link Cleaner privacy policy
description: The privacy policy both stores link to, saying what Link Cleaner handles, where, for how long, and that nothing is sent anywhere.
tags: [store, privacy]
status: draft
generated: { by: claude-code/2.1.318, at: 2026-11-04T06:35:56Z }
sources:
  - id: compliance
    resource: ../audit/compliance.md
  - id: architecture
    resource: ../ARCHITECTURE.md
  - id: no-network
    resource: ../../tests/no-network.test.ts
---

# Link Cleaner privacy policy

*Draft, for the owner's wording (docs/PLAN.md, Phase 7). The facts below are what the code does
today; the words are the owner's to set.*

**Link Cleaner sends nothing anywhere.** It has no server, no account, no analytics and no remote
rules. Every rule ships inside the extension, and a test fails the build if the extension's code
holds any way to reach the network[^no-network].

## What it handles, on your device only

| What | Why | Where it stays | For how long |
|---|---|---|---|
| The addresses of pages you open | To remove tracking parameters before the request leaves the browser | In the browser, as it loads the page | Not kept |
| The site and the parameter names removed on each tab | To show you, in the popup, what was removed on this tab | The browser's session storage, on your device | Until the tab or the browser closes, at most the last 20 per tab |
| The sites you turned off, and the parameters you chose to keep on a site | To honour your choice | The browser's local storage, on your device; not synced to an account | Until you change them or remove the extension |
| The parameter names you add to remove everywhere | To remove them | The browser's local storage, on your device; not synced | Until you remove them or the extension |
| How many links were cleaned since you installed it, a single number | To show you the total in the popup | The browser's local storage, on your device | Until you remove the extension |
| Whether cleaning is paused, and whether the toolbar button shows a count | To honour your choice | The browser's local storage, on your device | Until you change them |
| A settings file you export | To move your settings to another machine | Wherever you save it; the extension never reads it again unless you import it | As long as you keep it |
| A link, the page, or text you select, that you choose to copy clean | To put the clean link on your clipboard | Your clipboard | Until you copy something else |

The Chrome Web Store counts web addresses as "web browsing activity" even when they are handled
only on the device[^compliance], so Link Cleaner declares it: handled locally, for the single
purpose above, never transmitted, never sold, never used for anything else.

## Who to contact

The owner's contact goes here before submission.

[^no-network]: [tests/no-network.test.ts](../../tests/no-network.test.ts), run by `make gate`.
[^compliance]: [Audit, compliance](../audit/compliance.md), CMP-03.
