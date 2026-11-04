# Handoff: Plainlink (formerly Link Cleaner)

If you are picking this work up, human or model: read this file top to bottom first. The `handoff` skill
refreshes it; it describes the current state.

Last updated: 2026-11-01, after Phase 7 and an independent review (four gaps found and fixed).

## Where things stand

| Area | State | Proof |
|---|---|---|
| Scaffold | Created from the kit | `.copier-answers.yml` |
| Gate | Green | `make gate` |
| Kickoff | `docs/PLAN.md`, `docs/METHOD.md`, `docs/DELIVERABLES.md` drafted; not approved | `make docs-status` |
| Audit | `docs/AUDIT.md` and `docs/audit/` drafted, 24 findings; probes re-runnable | `node docs/audit/probes/p05-chain.mjs` |
| Personas | `docs/USERS.md` drafted (P-01 to P-04, UC-01 to UC-06), from URL Cleaner's reviews | `docs/USERS.md` |
| Architecture | `docs/ARCHITECTURE.md` drafted, decisions AD-01 to AD-09, deviations DV-01 to DV-14 | `docs/ARCHITECTURE.md` |
| Key metrics | `docs/KEY_METRICS.md`, NS-01, DR-01 to DR-04, GR-01 to GR-03; approved unreviewed | `make trace` |
| Phase 1, tracer bullet | Done: `utm_source` stripped end to end in Chromium; NS-01 attested 1.0 over 1 case | `npm run build && make gate && make check C=ts-e2e` |
| Phase 2, parameter list and corpus | Done: 21 global and 4 host names; 18 tracked and 14 must-not-touch URLs, in vitest and in Chromium; NS-01, DR-01, GR-01, GR-02 attested 1.0 | `make gate` |
| Phase 3, redirect wrappers | Done: four wrapper hosts unwrapped by the content script, unsafe targets refused; DR-04 attested 1.0 | `make gate` |
| Phase 4, copy and popup | Done: Copy clean link, popup count and list, off on this site; DR-02, DR-03, DR-04 attested 1.0 | `make gate` |
| Phase 5, kept parameters | Done: keep a name on a site from the popup; DR-03 attested 1.0 | `make gate` |
| Phase 6, Firefox | Built and linted (`dist-firefox/`, `web-ext lint` 0 errors); not run in a Firefox: DV-15 | `make gate` |
| Phase 8, ping and referrer | Done: the content script drops `ping` and caps the referrer at the origin (AD-10) | `make gate` |
| Phases 9 to 12 | Done on branch: maintenance setup, own parameters, settings file, Amazon and AMP links, current page's link by Alt+Shift+C, Firefox for Android (declared, not run) | `make gate` |
| Phases 13 to 17 | Done on branch: more trackers and wrappers, total, pause, count on button, settings page with Test a link, copy selection, welcome page, es/de/fr, axe in CI, store images, Edge notes | `make gate` |
| Phase 7, stores | Ready to submit but for the owner's part: `npm run package`; drafts in `docs/store/`; no icons yet | `npm run package` |

## Open, for the owner

- **Gates 0 to 3 are approved on your word but not reviewed** (2026-11-01, `docs/log.md`). Review them in one sitting (`make review`); `make docs-reopen DOC=<file>` reopens any you disagree with.
- Confirm or correct the **Assumption:** fields in `docs/USERS.md` and the defaults AD-01 to AD-09 (notably AD-04, `storage.local` over `storage.sync`).
- Say whether to push `claude/clever-goldberg-ttqj26`.
- `docs/DELIVERABLES.md` and the metric cards NS-01, DR-01 to DR-04, GR-01, GR-02 changed after your approval (measured values) and wait for it again.
- **Firefox:** fetching a Firefox binary was refused in this session. Decide how Firefox is proved (a manual load in `about:debugging`, or a CI job that installs Firefox), and confirm the add-on id `link-cleaner@nickharder.github.io`.
- **Store submission:** the icons exist (`src/icons/`, yours to approve or redraw); the listing's and the privacy policy's words and contact line (`docs/store/`), the developer accounts, the Chrome Web Store fee, then the submissions.
- The popup's wording and look are placeholders: your creative call (`src/popup/`).
- On your machine: `npm ci` (adds esbuild, Playwright 1.63.0, `@types/chrome`), then load `dist/` unpacked once.

## How to check your work

```bash
make bootstrap    # once per clone
make gate         # everything a push must pass
```

## Rules

In `AGENTS.md`, this project's own included: every session reads that file.

## Where everything is

- `AGENTS.md`: instructions for coding agents (commands, working rules).
- `docs/index.md`: what the project knows, a level at a time; `docs/METHOD.md` is the gates and the
  build order.
- `docs/log.md`: what changed and why, newest first.
- `.claude/skills/`: the skill behind each gate.
- `scripts/gate.sh`: the one definition of what a push must pass.

## Do not commit

In `AGENTS.md`.

## Settled; do not reopen without the owner

The decisions of 2026-11-01 in `docs/PLAN.md`: own rule list, publish to both stores, Chrome and
Firefox, esbuild, and doing what URL Cleaner does not (`docs/research/url-cleaner-reviews.md`).

## Known limitations

Nothing yet.

## History

In `docs/log.md`, newest first.
