---
type: Research
title: What URL Cleaner's users say it gets wrong
description: The Chrome Web Store reviews of the URL Cleaner extension the owner shared at kickoff, and what each one asks Link Cleaner to do differently.
tags: [competitors, users]
status: stable
generated: { by: claude-code/2.1.316, at: 2026-11-01T19:39:47Z }
sources:
  - id: owner-paste
    resource: "The owner's message in the kickoff session, 2026-11-01: the Chrome Web Store listing of URL Cleaner (3.5 of 5 from 11 ratings, about 7,000 users) and its ten English reviews"
verified:
  - { by: human:nickharder, at: 2026-11-01T20:50:11Z }
approved_sha256: c3ff5401ee99f05fe68615785a26cb8484c7e7cb8c16fde82ea674c4dc50b5d4
---

# Why this exists

The owner shared these reviews at kickoff and asked for two things: that the personas take them into
account, and that Link Cleaner "set ourselves apart from url cleaner and do what it doesnt"[^owner-paste].
The `define-personas` gate reads this concept; `docs/PLAN.md` turns it into requirements.

Reviewers are named here only by date: the names add nothing the product needs.

# The reviews, as the store showed them

| Date | Stars or verdict | What it says (shortened) | Found helpful |
|---|---|---|---|
| 2026-10-11 | Request | "Some sites need args to work. It would [be] more useful if users could add domains with exempted args (ie. youtube)." | none shown |
| 2026-09-22 | Negative | "trash" | 1 found unhelpful |
| 2026-08-16 | Positive | "Very simple, effective, and clean." | 1 of 1 |
| 2026-07-28 | Positive | The featured alternatives did not work for them; this one does. | none shown |
| 2026-04-17 | Negative | "fails to get rid of UTM"; they moved to another extension. | 3 of 3 |
| 2025-11-26 | Negative | "Doesnot work. -> Uninstalling." | 5 of 5 |
| 2025-10-20 | Positive | Copies a clean link in one click, on demand, "instead of being always-on"; broke nothing. | 2 of 2 |
| 2025-09-30 | Negative | "Didn't work" | 2 of 3 |
| 2024-12-14 | Positive | Cuts the tracking off a link and copies it in one click. | 3 of 4 |
| 2024-04-04 | Negative | "allows you to copy clean urls, but they are still garbage in the address bar" | 13 of 15 |

# What they ask of Link Cleaner

| Theme | Evidence | What Link Cleaner does about it |
|---|---|---|
| The address bar stays dirty: it only cleans what you copy | 2024-04-04, the most-helpful review (13 of 15) | Cleans every navigation in the browser's network stack, so the address bar shows the clean URL (brief; Phase 1) |
| "Doesn't work" with no way to tell | 2026-04-17, 2025-11-26, 2025-09-30: 10 of 11 found these helpful | A public corpus of tracked to clean URLs, green before every push (Phase 2); the popup shows what was removed on this tab, so a user can see it working (Phase 4) |
| Some sites need a parameter kept | 2026-10-11 | Turn it off for a site (brief), and keep one named parameter on one site, such as `t` on youtube.com (Phase 5) |
| One-click copy is liked | 2025-10-20, 2024-12-14 | "Copy clean link" stays, and works even where auto-clean is off (brief; Phase 4) |
| Simple, breaks nothing | 2026-08-16, 2025-10-20 | The must-not-touch corpus (Phase 2) and no settings a user must touch to start |

[^owner-paste]: The owner's kickoff messages, 2026-11-01.
