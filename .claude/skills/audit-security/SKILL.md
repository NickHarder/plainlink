---
name: audit-security
description: Runs a local security review on request (secret scan with gitleaks, static analysis with semgrep, and the dependency audit of each language the project uses), verifies each result by reading the code, and reports findings by severity with reproductions. Use when the owner explicitly asks for a security audit or scan; never run it as part of the gate or on your own initiative.
disable-model-invocation: true
metadata:
  version: "1.5.0"
---

# Audit security (on demand)

This is the slow, thorough scan. The gate and the pre-push hook stay fast and do not run it; run it
only when the owner asks.

## Before running

1. `make security-scan` prints the plan and runs nothing: the scope (by default the files this
   project's owner wrote and the kit files the project changed, from `make kit-files`; the kit's
   unchanged files are proven by the kit's own tests and CI; every tracked file when the command
   cannot sort them, and why), the languages (the `languages` answer in `.copier-answers.yml`, and
   each lock file git tracks), each scanner's command, what the command downloads, and which scanner
   is not installed and would be skipped. In a fork, name the directories; upstream code is out of
   scope unless the owner says otherwise. Each language has its semgrep pack and its dependency
   auditor:

   | Language | Semgrep pack | Dependency audit, from the lock file |
   |---|---|---|
   | Python | `p/python` | `pip-audit` (`uv.lock`) |
   | TypeScript, JavaScript | `p/typescript`, `p/javascript` | `npm audit` (`package-lock.json`) |
   | Go | `p/golang` | `govulncheck` (`go.sum`) |
   | Rust | `p/rust` | `cargo audit` (`Cargo.lock`) |

2. Read the plan to the owner and get a yes to the downloads it names: `uvx` fetches semgrep and
   pip-audit into the uv cache on first use, semgrep fetches its rule packs from semgrep.dev,
   `npm audit` asks the npm registry, and `govulncheck` and `cargo audit` come with their own
   toolchains. Install nothing the owner has not agreed to. A scanner that is missing is said and
   skipped, never installed: `make tools` installs gitleaks, with the owner's yes.

## Steps

1. **Scan.** `make security-scan CONFIRM=1 [OUT=<folder>]` runs each installed scanner, each
   report a JSON file in the scratch folder (`$TMPDIR/security-audit` unless `OUT` names one),
   and prints the counts each report holds, by severity: the secrets in the git history (`gitleaks
   git`, redacted; an untracked `.env` holding real keys is not read), static analysis of the scope
   (semgrep with the packs above, `p/secrets` and `p/owasp-top-ten`), and the dependency audit of
   each lock file, in its folder. Never print a secret; the reports are redacted.
2. **Verify.** A scanner result is a candidate, not a finding. Open the code at each location and decide
   whether it is real. Drop a false positive with one line saying why.
3. **Report.** Write `docs/audit/security-review.md`, findings ordered critical, high, medium, low,
   each in this form:

```markdown
### [SR-NN] <short title>
- **Severity:** critical | high | medium | low | info
- **Location:** `path:line`
- **Reproduction:** the exact command that shows it
- **Impact:** what an attacker gains, or what leaks
- **Mitigation:** the smallest fix
```

   The file is a concept of the knowledge bundle and carries `type: Security Review`; the
   `write-okf-concept` skill has the rules. Run `make docs-index` after writing it. Its ids are
   `SR-NN`. `docs/audit/security.md` and `SEC-NN` belong to the security area of `audit-codebase`,
   and an id names one thing.

   Then tell the owner the counts by severity, the critical and high findings in a sentence each, and
   which steps were skipped.

## Rules

- Report, do not fix, unless the owner asks for the fix.
- A finding without a reproduction is not a finding.
- If a real secret is found in the history, say so first and plainly: it must be revoked, and removing
  it from the files does not do that.

## Acceptance

- [ ] Every step ran, or the report says which were skipped and why
- [ ] Every finding was verified against the code and has a reproduction
- [ ] No secret value appears in the report or in the conversation
- [ ] The report carries `type: Security Review`, and the index of `docs/audit/` lists it
