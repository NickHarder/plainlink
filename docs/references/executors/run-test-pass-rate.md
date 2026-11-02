---
type: Reference
title: How to run a test pass-rate computation
description: The command that runs the browser or unit pass-rate computation and the receipt it hands back for make attest.
tags: [metrics, measurement]
status: draft
generated: { by: claude-code/2.1.316, at: 2026-11-01T21:15:08Z }
---

# Run it

```bash
npm run build && npm run measure -- browser
make attest C=docs/computations/browser-pass-rate.md CLAIMED=1.0 P="metric=NS-01" RECEIPT=test-results/receipt-browser.json
```

```bash
npm run measure -- unit
make attest C=docs/computations/unit-pass-rate.md CLAIMED=1.0 P="metric=DR-01" RECEIPT=test-results/receipt-unit.json
```

`scripts/measure.ts` runs the computation's command, word for word, from the repository's root,
and writes `test-results/receipt-<runner>.json`. The receipt is the evidence of one run and is not
committed (`test-results/` is ignored).

# The receipt

| Field | What it holds |
|---|---|
| `arguments` | The command that ran, as a list of words |
| `report_file` | The runner's JSON report, relative to the repository's root |
| `report_sha256` | The SHA-256 of that report's bytes, taken right after the run |
| `exit_status` | The runner's exit status; the attester reads the report, not this |
