---
type: Guide
title: Keeping Link Cleaner working
description: What changes under Link Cleaner after release, how each change is caught without any usage data, how often, and the steps of a release.
tags: [maintenance, release]
status: draft
generated: { by: claude-code/2.1.318, at: 2026-11-04T06:35:57Z }
sources:
  - id: owner
    resource: "The owner's request of 2026-11-02: carry out the maintenance plan"
  - id: ci
    resource: ../../.github/workflows/ci.yml
  - id: pins
    resource: ../../.github/workflows/pins.yml
---

# What moves, and how it is caught

Link Cleaner has no telemetry by design, so nothing tells us a link went uncleaned except a test
or a person. The plan rests on both.

| What changes | How it is caught | How often |
|---|---|---|
| New tracking parameters, wrappers or Amazon forms | The issue form "A link was not cleaned" (`.github/ISSUE_TEMPLATE/`), linked from the popup's "Report a problem" | When reported |
| A site that breaks on a removed name | The issue form "A site broke"; the user turns the site off or keeps the name meanwhile | When reported |
| Chromium's or Firefox's behaviour | CI on every pull request, and the scheduled weekly run of CI on the default branch (Wednesday 05:41 UTC)[^ci] | Weekly |
| Pinned actions and tools | `pins.yml`, weekly (Monday 06:23 UTC)[^pins]; `make pins` on a machine | Weekly |
| npm dependencies | `npm outdated`, then `npm update` on a branch; CI is the check; `npm audit --audit-level=high` runs in CI | Monthly |
| Store policies | Read the Chrome Web Store and Firefox Add-ons policies in force before each submission (Firefox's change on 2026-12-01) | Each release |

# Turning a report into a fix

1. **A missed tracker.** Find a documented source for the name. Add a tracked case to
   `tests/corpus/cases.ts` and see it fail, then add the name to `src/rules/data.ts` with its
   source. A name that is functional anywhere goes on a host rule, never the global list.
2. **A broken site.** Add the URL to `mustNotTouchUrls` and see it fail, then move the name off
   the global list or narrow it to the hosts where it tracks.
3. **A browser change.** Reproduce it in the failing CI job, fix the core so it copies the
   browser again (as `browserQueryStyle` does for Firefox's bare keys), and record it in
   [the architecture's deviation register](../ARCHITECTURE.md).

# A release

1. Every change for it is merged; CI on the default branch is green.
2. Bump `version` in `package.json` (both manifests read it), add a `docs/log.md` entry.
3. `npm run package`: it refuses unless two builds are byte-identical, then writes the Chrome
   and Firefox zips and the source archive into `artifacts/`.
4. Load `dist/` unpacked once and open a tracked link; load `dist-firefox/` in Firefox once.
5. Read both stores' policies in force that day; check the listing and the privacy policy in
   [the store documents](../store/listing.md) still say what the code does.
6. Upload the Chrome zip to the Chrome Web Store and to Microsoft Edge Add-ons (Partner Center:
   the same Manifest V3 build runs in Edge, and Edge's store does not count toward Chrome's
   limit), and the Firefox zip with the source archive to Firefox Add-ons. Tag the merged commit
   `v<version>`.
7. When the interface changed, run `npm run store-images` and upload the new screenshots; when a
   message changed, translate it in `src/i18n/messages.ts` (a language missing one does not
   compile) and have a speaker of each language read it.

[^ci]: [ci.yml](../../.github/workflows/ci.yml), the `schedule` trigger.
[^pins]: [pins.yml](../../.github/workflows/pins.yml).
