---
type: Attested Computation
title: The unit pass rate of one metric
description: The share of a metric's vitest unit and corpus cases that pass.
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
of its own into the run. 

# Computation

    npx vitest run --reporter=json --outputFile=test-results/unit-report.json
