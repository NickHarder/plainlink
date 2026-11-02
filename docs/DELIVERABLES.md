---
type: Deliverables
title: "Deliverables: every requirement of Link Cleaner, where it is met and how it is proved"
description: One row for each requirement of the brief and of the owner's kickoff answers, with its status, the phase of the plan that meets it and the proof.
tags: [plan, kickoff]
status: stable
generated: { by: claude-code/2.1.316, at: 2026-11-02T17:01:33Z }
sources:
  - id: brief
    resource: ../BRIEF.md
  - id: owner
    resource: "The owner's answers and messages in the kickoff session, 2026-11-01"
verified:
  - { by: human:nickharder, at: 2026-11-01T20:50:10Z }
approved_sha256: ad17379d6c0be809713dcaca6224011c584b7d7d9dd3345cd228547f45e43739
---

# Requirements

The brief sets no deadline, so no row has a due date. A hard gate: no product code before
`docs/AUDIT.md` is committed ([METHOD.md](METHOD.md)). Phases are those of [PLAN.md](PLAN.md).

| Requirement | Status | Where | Proof |
|---|---|---|---|
| R1. A Chrome extension, Manifest V3 (brief) | Met | Phase 1 | `dist/manifest.json` has `manifest_version: 3`; the e2e suite loads it in Chromium: `make check C=ts-e2e`, 1 passed (Phase 1, 2026-11-01) |
| R2. Tracking params (utm_*, fbclid, gclid, msclkid, mc_eid, igshid, ...) gone before the request leaves the browser (brief) | Met | Phases 1, 2 | `tests/e2e/strip.spec.ts`: the local server never sees them; `tests/corpus/tracked.test.ts`, with the `utm_` names written out ([ARCHITECTURE.md](ARCHITECTURE.md), `DV-04`); `tests/e2e/parity.spec.ts`: the server sees exactly what `cleanUrl` returns; in Chromium, Phase 2 (2026-11-01): 21 global and 4 host names, NS-01 attested 1.0 over 21 cases; Firefox is R15 |
| R3. The address bar shows the clean URL, not only copied links (owner: do what URL Cleaner does not) | Met | Phases 1, 2 | Browser test: the page URL is clean after a typed URL and after a link click; Phase 2: typed, clicked and framed URLs land clean in `tests/e2e/strip.spec.ts` |
| R4. A cleaned URL never changes where the page goes (brief's invariant) | Met | Phase 2 | `tests/corpus/must-not-touch.test.ts`, green before every push; Phase 2: 14 must-not-touch URLs byte for byte in Chromium, GR-01 attested 1.0 |
| R5. Redirect wrappers (google.com/url?q=, l.facebook.com/l.php?u=, youtube.com/redirect?q=, ...) skipped: land on the real destination (brief) | Met | Phase 3 | `tests/core/unwrap.test.ts`; browser test on a page of wrapped links; Phase 3 (2026-11-01), in Chromium: google.com/url, l.facebook.com/l.php, youtube.com/redirect and l.instagram.com, DR-04 attested 1.0; unsafe targets refused |
| R6. Right-click a link: "Copy clean link" (brief) | Met | Phase 4 | Browser test: the clipboard holds the clean URL, copied through the offscreen document (`DV-07`), on a site turned off too; Phase 4 (2026-11-01): `tests/e2e/copy.spec.ts` reads the clean, unwrapped link back from the clipboard, also on a site turned off; the browser menu itself is not clicked by a test |
| R7. The popup shows how many links were cleaned on this tab (brief) | Met | Phase 4 | Browser test on the popup after a tracked visit; Phase 4: `tests/e2e/popup.spec.ts`, DR-02 attested 1.0; the popup wording waits for the owner |
| R8. The popup shows what was removed on this tab, so a user can see it working (owner: do what URL Cleaner does not) | Met | Phase 4 | Browser test: the popup lists the removed parameter names, from `webRequest.onBeforeRedirect` checked against `cleanUrl` (`DV-06`), and names a site without host access (`DV-13`); Phase 4: the popup lists each removed name with its count; the no-access notice is tested in `tests/core/popup-view.test.ts` only, since a test cannot withhold a required host permission |
| R9. Turn it off for one site when a site breaks (brief) | Met | Phase 4 | Browser test: with the site off, its tracked URL is untouched and another site's is cleaned; Phase 4: `tests/e2e/site-switch.spec.ts` turns a site off and on from the popup, DR-03 attested 1.0 |
| R10. Keep one named parameter on one site, such as `t` on youtube.com (owner: URL Cleaner's reviewers asked for it) | Met | Phase 5 | `tests/core/exemptions.test.ts`; `tests/rules.test.ts` (the global rule excludes the host, `DV-02`); browser test across two hosts; kept in `storage.local` (`DV-11`); Phase 5 (2026-11-01): `tests/e2e/exemptions.spec.ts` keeps `si` on www.youtube.com from the popup, still removes it on open.spotify.com, and removes it again once dropped; `t` itself is never on the list, so it is never removed |
| R11. Nothing leaves the machine: no analytics, no remote rule fetching, no account (brief) | Met | Phases 1, 7 | The no-network scan of the built bundle; the permission list test; settings in `storage.local`, not synced (`DV-11`); Phase 7 (2026-11-01): `tests/no-network.test.ts` scans both builds for any network API or address and was seen to fail on a planted fetch; settings in `storage.local` only; the manifests ask for exactly the justified permissions |
| R12. TypeScript, strict; no backend (brief) | Met | Phase 1 | `make gate` (`ts-types` under `strict`); the repository has no server code; green on Phase 1 (2026-11-01) |
| R13. Tests run offline in seconds (brief) | Met | Phases 1, 2 | `make gate` tests group timing in its output; the e2e suite uses only a local server; Phase 1: the whole tests group, unit and browser, in 9 s |
| R14. Our own rule list, every entry tested (owner, 2026-11-01) | Met | Phase 2 | Each entry of `src/rules/data.ts` appears in the tracked corpus; Phase 2: GR-02 attested 1.0; every entry has a source and a corpus case |
| R15. Firefox as well as Chrome (owner, 2026-11-01) | Met differently: cleaning runs in Firefox in CI; the popup and HTTPS-preloaded hosts are tested in Chromium only (DV-15) | Phase 6 | `web-ext lint`; the Firefox manifest test (`gecko.id`, `data_collection_permissions`, `DV-08`); the strip test in Firefox, or the recorded deviation; Phase 6 (2026-11-01): `dist-firefox/` built, `web-ext lint` 0 errors in the gate, the Firefox manifest tests pass; no Firefox ran, so a manual load is the owner's; 2026-11-02: CI's `firefox` job loads the build into Firefox 158 and every tracked and must-not-touch corpus URL on a `.example` host reaches the server as expected (run 41391717316) |
| R16. Published on the Chrome Web Store (owner, 2026-11-01) | Owner to do | Phase 7 | The store listing's address, after the owner registers, pays the fee and submits; ready: `npm run package` writes the zips and the source archive, reproducibly; icons in `src/icons/` (2026-11-02); the listing and the privacy policy wait for the owner |
| R17. Published on Firefox Add-ons (owner, 2026-11-01, with Firefox in scope) | Owner to do | Phase 7 | The listing's address, after the owner registers and submits with the source archive (`DV-10`); ready: `npm run package` writes the zips and the source archive, reproducibly; icons in `src/icons/` (2026-11-02); the listing and the privacy policy wait for the owner |
| R18. The personas take URL Cleaner's reviews into account (owner, 2026-11-01) | Met | Phase 0 | `docs/USERS.md` cites [the reviews](research/url-cleaner-reviews.md); gate 2 (2026-11-01): P-02 to P-04 and UC-01 to UC-06 cite them by date |
| R19. A link's `ping` beacon is not sent (owner, 2026-11-02) | Met | Phase 8 | `tests/e2e/link-privacy.spec.ts`: no request to the ping address after a click in Chromium, where the same page sends one with the extension stepped aside; Firefox does not send pings by default |
| R20. Another site learns only the page's origin as referrer (owner, 2026-11-02) | Met | Phase 8 | `tests/e2e/link-privacy.spec.ts`: the `Referer` header and `document.referrer` are `https://source.example/` on a page asking for `unsafe-url`; the referrer check in CI's `firefox` job |
| R21. Weekly CI, issue forms, a report link and a maintenance guide (owner, 2026-11-02) | Met | Phase 9 | `.github/workflows/ci.yml` `schedule`; `.github/ISSUE_TEMPLATE/`; `docs/guides/maintenance.md`; the report link case of `tests/e2e/settings-file.spec.ts` |
| R22. Remove a parameter of my own, everywhere (owner, 2026-11-02; UC-07) | Met | Phase 10 | `tests/core/custom-parameters.test.ts`; `tests/e2e/custom-parameters.spec.ts`: added in the popup, the server no longer sees it; dropped, it sees it again |
| R23. Amazon product links cut to `/dp/<id>` (owner, 2026-11-02; UC-08) | Met differently: in links and copies, not the address bar (AD-11, DV-16) | Phase 11 | `tests/core/rewrite.test.ts`; `tests/e2e/rewrite.spec.ts`; the Amazon case of `tests/e2e/copy.spec.ts` |
| R24. Google AMP pages skipped to the publisher (owner, 2026-11-02; UC-09) | Met | Phase 11 | `tests/core/rewrite.test.ts`; `tests/e2e/rewrite.spec.ts` |
| R25. Copy the clean link of the current page, by menu and shortcut (owner, 2026-11-02; UC-10) | Met | Phase 11 | The shortcut case of `tests/e2e/copy.spec.ts`: the clipboard holds the page's clean link and the toolbar button shows a check; the `commands` case of `tests/manifest.test.ts` |
| R26. Settings export and import as a file (owner, 2026-11-02; UC-11) | Met | Phase 10 | `tests/core/settings-file.test.ts`; `tests/e2e/settings-file.spec.ts`: exported, imported only after the summary is confirmed, a wrong file refused |
| R27. Firefox for Android (owner, 2026-11-02; UC-12) | Met differently: declared and linted, not run on Android (DV-17) | Phase 12 | The `gecko_android` case of `tests/manifest.test.ts`; `web-ext lint` with no Android warning; a manual load on a phone is the owner's |
