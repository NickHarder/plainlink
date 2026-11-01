---
type: Attested Computation
title: The browser pass rate of one metric
description: The share of a metric's browser specs, run in Chromium against the built extension and a local server, that pass.
tags: [metrics, measurement]
status: draft
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-01T21:15:07Z }
runtime: shell
parameters:
  - { name: metric, type: string, required: true }
executor:
  resource: /references/executors/run-test-pass-rate.md
  receipt: [arguments, report_file, report_sha256]
attester:
  resource: /references/attesters/test_pass_rate.py
---

# What it measures

The share of the cases whose title carries the metric's id in brackets (`[NS-01]`) that passed,
in one run of the whole suite at one commit. The run is the whole suite, never a filtered one: the
metric parameter only chooses which cases the attester counts, so a value cannot bring an argument
of its own into the run. The build in `dist/` must be current: `npm run build` first.

# Computation

    npx playwright test
