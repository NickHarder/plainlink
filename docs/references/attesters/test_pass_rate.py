"""The attester of the two test pass-rate computations (docs/computations/).

It reads a receipt that scripts/measure.ts wrote, and checks two things from the receipt and the
report it points at, never from what anyone says:

1. Provenance: the arguments that ran are the contract's computation, word for word, and the
   report's bytes still hash to the receipt's SHA-256.
2. Fidelity: the claimed value is the share of the metric's cases that passed, read again from the
   report. A metric's cases are the tests whose title carries its id in brackets, as `[NS-01]`.

It reads Playwright's and vitest's JSON reports, and imports the standard library only.
"""

from __future__ import annotations

import hashlib
import json
import shlex
from pathlib import Path
from typing import cast

JsonObject = dict[str, object]


def playwright_outcomes(suite: JsonObject) -> list[tuple[str, bool]]:
    """Return each spec's title and whether it passed, from a Playwright suite and its children."""
    specs = cast(list[JsonObject], suite.get("specs", []))
    own_outcomes = [
        (str(spec.get("title", "")), spec.get("ok") is True) for spec in specs
    ]
    child_suites = cast(list[JsonObject], suite.get("suites", []))
    child_outcomes = [
        outcome
        for child_suite in child_suites
        for outcome in playwright_outcomes(child_suite)
    ]
    return own_outcomes + child_outcomes


def vitest_outcomes(report: JsonObject) -> list[tuple[str, bool]]:
    """Return each test's full name and whether it passed, from a vitest JSON report."""
    test_files = cast(list[JsonObject], report.get("testResults", []))
    return [
        (str(assertion.get("fullName", "")), assertion.get("status") == "passed")
        for test_file in test_files
        for assertion in cast(list[JsonObject], test_file.get("assertionResults", []))
    ]


def outcomes_of(report: JsonObject) -> list[tuple[str, bool]]:
    """Return the outcomes of whichever runner wrote the report."""
    if "testResults" in report:
        return vitest_outcomes(report)
    root_suites = cast(list[JsonObject], report.get("suites", []))
    return [outcome for suite in root_suites for outcome in playwright_outcomes(suite)]


def attest(
    *,
    computation: str,
    parameters: dict[str, object],
    receipt: dict[str, object],
    claimed_value: object,
) -> dict[str, object]:
    """Return whether the claimed value is the pass rate the sanctioned run produced."""
    expected_arguments = shlex.split(computation.strip())
    ran_arguments = receipt.get("arguments")
    if ran_arguments != expected_arguments:
        return {
            "ok": False,
            "reason": f"the run was {ran_arguments}, not the computation {expected_arguments}",
            "details": {},
        }
    report_path = Path(str(receipt.get("report_file", "")))
    if not report_path.is_file():
        return {
            "ok": False,
            "reason": f"the report {report_path} is not there",
            "details": {},
        }
    report_bytes = report_path.read_bytes()
    report_sha256 = hashlib.sha256(report_bytes).hexdigest()
    if report_sha256 != receipt.get("report_sha256"):
        return {
            "ok": False,
            "reason": "the report changed after the run",
            "details": {},
        }
    metric_tag = f"[{parameters.get('metric', '')}]"
    report = cast(JsonObject, json.loads(report_bytes))
    metric_outcomes = [
        passed for title, passed in outcomes_of(report) if metric_tag in title
    ]
    if not metric_outcomes:
        return {"ok": False, "reason": f"no case carries {metric_tag}", "details": {}}
    passed_count = sum(1 for passed in metric_outcomes if passed)
    case_count = len(metric_outcomes)
    measured_rate = passed_count / case_count
    details: dict[str, object] = {"passed": passed_count, "cases": case_count}
    try:
        claimed_rate = float(str(claimed_value))
    except ValueError:
        return {
            "ok": False,
            "reason": f"{claimed_value!r} is not a number",
            "details": details,
        }
    if abs(claimed_rate - measured_rate) > 1e-9:
        return {
            "ok": False,
            "reason": f"the run measured {measured_rate}, not {claimed_rate}",
            "details": details,
        }
    return {"ok": True, "reason": None, "details": details}
