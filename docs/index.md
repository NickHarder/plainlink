---
okf_version: "0.2"
---

# Architecture

* [Architecture: one dynamic ruleset, one pure core, and a popup that checks its own work](ARCHITECTURE.md) - How Link Cleaner is built from the audit's findings and the users' six use cases, with its trust boundaries, one navigation traced end to end, the verification design, failure behavior per dependency, the deviation register, the traceability matrix and the tracer bullet.

# Audit

* [Audit: the extension platforms and stores Link Cleaner builds on](AUDIT.md) - What the Chrome and Firefox Manifest V3 platforms, the two stores' policies and the npm dependencies mean for Link Cleaner, from probes run in headless Chromium and the stores' own pages, with what each finding changes in the plan.

# Deliverables

* [Deliverables: every requirement of Link Cleaner, where it is met and how it is proved](DELIVERABLES.md) - One row for each requirement of the brief and of the owner's kickoff answers, with its status, the phase of the plan that meets it and the proof.

# Key Metrics

* [Key metrics: what proves Link Cleaner keeps its promise, measured without watching anyone](KEY_METRICS.md) - The north star, four drivers and three guardrails that prove the promise to the owner in USERS.md, each a pass rate or a count from the vitest corpus and the Playwright browser tests, since the extension collects no usage data by design.

# Method

* [Method: gated, skill-driven delivery](METHOD.md) - The gates this project moves through, the skill behind each one, and the build order.

# Plan

* [Plan: Link Cleaner, from the brief to two stores](PLAN.md) - The phases that take Link Cleaner from an empty starter to a Chrome and Firefox extension that strips tracking from links, each with its tests, its proof and where the owner acts.

# Users

* [Users: who Link Cleaner is for, the moments it serves and what it refuses](USERS.md) - The owner as the primary persona, five secondary users (three from URL Cleaner's reviews, the sharer and the power user) who mark the extension's trust boundaries, the pages and requests it refuses, the moments in a day of browsing and the twelve use cases that trace to them.

# Subdirectories

* [audit](audit/index.md) - 5 concepts: Audit Area.
* [computations](computations/index.md) - 2 concepts: Attested Computation.
* [guides](guides/index.md) - 1 concept: Guide.
* [metrics](metrics/index.md) - 8 concepts: Metric.
* [references](references/index.md) - 2 concepts: Reference.
* [research](research/index.md) - 1 concept: Research.
* [rules](rules/index.md) - 1 concept: Rule.
* [store](store/index.md) - 2 concepts: Policy, Store Listing.

# History

* [log.md](log.md) - What changed and why, newest first.
