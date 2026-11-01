# The commands a reviewer needs. `make help` prints this header.
#
#   make tools         on Linux: the tools the gate needs that uv cannot install, at CI's versions. On a Mac, brew.
#   make bootstrap     once per clone: what the gate needs, the index of docs/, the git hooks. No API key needed.
#   make gate          everything a push must pass (scripts/kit.conf lists the groups). $0, offline.
#   make gate-lint     one group of the gate; also gate-tests, gate-evals and gate-secrets.
#   make docs-index    write the index files of the knowledge bundle in docs/ from its concepts.
#   make docs-status   where each document in docs/ stands: its status, who has checked it, its approval.
#   make docs-find [TYPE=] [STATUS=] [TAG=] [TIER=]   the documents in docs/ that match, one line each.
#   make docs-touch DOC="<file>..." [BY=<producer>/<version>|human:<id>]   after a rewrite or a reading that holds: who wrote the text as it is, and when; BY left out names this session's Claude Code.
#   make docs-log ENTRY="<text>" [AT=<date>]   one entry of docs/log.md, under today's date.
#   make look-ahead    before a pull request: what else may have to change with this branch. Notes, never red.
#   make skill-costs [S=<skill>]   what each skill's runs cost before, in tokens; with S, one skill's estimate.
#   make ledger        append this machine's runs of the project's skills to .claude/skill-costs.jsonl, each once.
#   make blockers [PLAN=<file>]    what blocks the work now, and where the plan will need the owner. Never red.
#   make status [PLAN=<file>] [PHASE=<n>]   where the work stands: the branch, the gates, the deliverables, the plan's phases, a rough ETA. Never red.
#   make handoff-facts [NO_GATE=1]   what the handoff states: the date and the commit, the branch, the gate, the look-ahead's notes, the drafts, the deliverables marked Owner to do. Never red.
#   make kit-files [JSON=1] [DIFF=1] [SCOPE=1]   which files the kit gave this project unchanged, and which are its own; SCOPE=1, the audit's scope line.
#   make security-scan [CONFIRM=1] [OUT=<folder>]   the audit-security skill's scanners: the plan and what each downloads; CONFIRM=1 runs them into the scratch folder, counts by severity.
#   make pins          has an action, a tool or a vendored library moved past its pin? Needs the network; never part of the gate.
#   make links         does every web address the documents name still answer? Needs the network; never part of the gate.
#   make kit-drift     is a newer release of the kit out? Asks the kit's source for its tags; needs the network; never part of the gate.
#   make doctor        is this machine ready? The tools and their versions, the hooks, the index files, in one report that never fails.
#   make checks        the project's own checks, in any language (scripts/checks.conf), which the gate runs.
#   make check C=<name>   run one of them.
#   make docs-approve DOC=<file> [REVIEW=<file>]   record the owner's approval of a document as it now is, or as their review holds it. The owner's call.
#   make docs-reopen DOC=<file>    put an approved document back to draft. The owner's call.
#   make review [OPEN=1] [FILE=1] [STOP=1]   the review dashboard, served from docs/ at a loopback address so the review you save lands in docs/reviews/; OPEN=1 opens it; FILE=1 writes one page under TMPDIR instead; STOP=1 stops the server.
#   make trace         the north star, what supports it, the use cases, the eval cases, and the gaps.
#   make attest C=<computation> CLAIMED=<value> [P="name=value ..."] [RECEIPT=<file>]   check a number against its run.
#   make kit-update    pull the kit's improvements into this project (copier update).
#
# The gate is defined in one place, scripts/gate.sh; the pre-push hook runs the same script.

include scripts/kit.conf

GATE := scripts/gate.sh

.PHONY: help tools bootstrap gate docs-index docs-status docs-find docs-touch docs-log look-ahead skill-costs ledger blockers status handoff-facts kit-files security-scan pins links kit-drift doctor checks check docs-approve docs-reopen review trace attest kit-update

# The header is the comment this file opens with, down to the first line that is not a comment.
help:
	@awk '/^#/ { sub(/^# ?/, ""); print; next } { exit }' Makefile

# gitleaks for the secret scan, and oasdiff in an API project, into ~/.local/bin (scripts/install_tools.sh).
tools:
	@scripts/install_tools.sh gitleaks$(if $(filter 1,$(API_PROJECT)), oasdiff)

bootstrap:
	@scripts/bootstrap.sh

gate:
	@$(GATE)

# One group: `make gate-lint` runs `scripts/gate.sh --only lint`.
gate-lint gate-tests gate-evals gate-secrets:
	@$(GATE) --only $(@:gate-%=%)

# After a concept is added, removed, retitled or described anew; the gate fails on a stale index.
docs-index:
	@scripts/okf_bundle.py index docs

docs-status:
	@scripts/okf_bundle.py status docs

# What this branch changed, and the documents, tests, handoff and log that may have to change with it.
look-ahead:
	@scripts/look_ahead.py

# Each action a workflow pins by commit, each tool the installer pins, the vendored library: has a
# newer release passed it? Reads GitHub and npm; changes nothing. The weekly pins.yml runs the same.
pins:
	@scripts/check_pins.py

# Each https:// address in README.md, HANDOFF.md, AGENTS.md and docs/, asked once. The weekly
# pins.yml runs the same.
links:
	@scripts/check_links.py

# The kit's newest release against the one .copier-answers.yml records; `make kit-update` is the change.
kit-drift:
	@scripts/kit_drift.py

# What the gate would find one tool at a time, all at once, with how to get each; exit 0 always.
doctor:
	@scripts/doctor.py

# From the transcripts on this machine and .claude/skill-costs.jsonl; with S, the median of that
# skill's history, or its floor and "no history".
skill-costs:
	@scripts/skill_costs.py report $(S)

# The runs of this project's skills from this machine's transcripts, each once; the ledger goes with
# the change, since a cloud container's transcripts go with the container.
ledger:
	@scripts/skill_costs.py append

# The gate, git, the gate ladder, the documents and deliverables that wait on the owner, the handoff's
# open items; and each `**You act:**` line of docs/PLAN.md, or of the plan PLAN names.
blockers:
	@scripts/blockers.py $(if $(PLAN),--plan $(PLAN),)

# The branch and the time since its first commit, the gate documents committed, the deliverables
# by status, the plan's phases with their hours; with PHASE, the share done and a rough ETA.
status:
	@scripts/status.py $(strip $(if $(PLAN),--plan $(PLAN)) $(if $(PHASE),--phase $(PHASE)))

# What HANDOFF.md states, read from the repository for the handoff skill: the date and the commit,
# the branch and what is not committed, the gate, the look-ahead's notes, the drafts and the
# documents changed since their approval, the deliverables marked Owner to do. NO_GATE=1 skips the gate.
handoff-facts:
	@scripts/status.py --handoff $(if $(NO_GATE),--no-gate,)

# The kit rendered again at the version .copier-answers.yml records, compared with what git tracks:
# an audit skips the kit's files the project never changed.
kit-files:
	@scripts/kit_files.py $(if $(JSON),--json,) $(if $(DIFF),--diff,) $(if $(SCOPE),--scope,)

# The audit-security skill's scanners, owner-only. Without CONFIRM=1 (and only 1) this prints each
# scanner's command and what it downloads, and runs nothing.
security-scan:
	@scripts/security_scan.py $(if $(filter 1,$(CONFIRM)),--confirm,) $(if $(OUT),--out "$(OUT)",)

# The checks in scripts/checks.kit.conf and scripts/checks.conf; with C, run the one of that name.
checks:
	@$(GATE) --list-checks

check:
	@$(GATE) --check "$(C)"

# After a rewrite, or a reading that holds: the concept's `generated` is who wrote the text as it
# is, and now; without BY, this session's Claude Code and its version, from the session's own
# transcript; DOC may name several concepts. The gate's drift note clears only so, and carries the
# git log that shows what changed.
docs-touch:
	@scripts/okf_bundle.py touch docs $(DOC) $(if $(BY),--by "$(BY)")

# One entry of the history, a bullet under today's date (AT=<year-month-day> for another); the
# write-okf-concept skill has the form.
docs-log:
	@scripts/okf_bundle.py log docs "$(ENTRY)" $(if $(AT),--at "$(AT)")

# Every filter given must match: a type in any case, a status, one tag, a trust tier.
docs-find:
	@scripts/okf_bundle.py find docs $(if $(TYPE),--type "$(TYPE)") $(if $(STATUS),--status "$(STATUS)") $(if $(TAG),--tag "$(TAG)") $(if $(TIER),--tier "$(TIER)")

# The owner's calls. An approval is of the concept as it is now, its body and its fields; a later
# change to either shows in the gate.
docs-approve:
	@test -n "$(DOC)" || { echo "docs-approve: name the document: make docs-approve DOC=docs/AUDIT.md" >&2; exit 64; }
	@scripts/okf_bundle.py approve docs "$(DOC)" --by "human:$(OWNER_ID)"$(if $(REVIEW), --review "$(REVIEW)",)

docs-reopen:
	@test -n "$(DOC)" || { echo "docs-reopen: name the document: make docs-reopen DOC=docs/AUDIT.md" >&2; exit 64; }
	@scripts/okf_bundle.py reopen docs "$(DOC)"

# The page is a view built from docs/ and thrown away; the review the owner saves from it is the
# record, under docs/reviews/, and the `apply-review` skill carries it into the documents. Served
# (the default), the page posts the review to a server on 127.0.0.1 that writes it there; the
# server starts once, in the background, and STOP=1 ends it. FILE=1 writes one page instead.
REVIEW_DIR := $(or $(TMPDIR),/tmp)/link-cleaner-review
REVIEW_PAGE := $(REVIEW_DIR)/dashboard.html
REVIEW_STATE := $(REVIEW_DIR)/server.json

review:
ifeq ($(STOP),1)
	@scripts/okf_bundle.py serve docs --owner "$(OWNER_ID)" --state "$(REVIEW_STATE)" --stop
else ifeq ($(FILE),1)
	@scripts/okf_bundle.py dashboard docs --out "$(REVIEW_PAGE)" --owner "$(OWNER_ID)" --commit "$$(git rev-parse --short HEAD 2>/dev/null || echo uncommitted)"
	@$(if $(filter 1,$(OPEN)),sh -c 'open "$$1" 2>/dev/null || xdg-open "$$1"' _ "$(REVIEW_PAGE)",true)
else
	@scripts/okf_bundle.py serve docs --owner "$(OWNER_ID)" --state "$(REVIEW_STATE)"$(if $(filter 1,$(OPEN)), --open,)
endif

trace:
	@scripts/okf_bundle.py trace docs

# Ask a computation's attester whether the receipt of a run backs a number. RECEIPT is where the
# run left its receipt; `make evals` leaves one in evals/out/. WRITE=docs/metrics/<metric>.md writes
# the dated "Measured" line into that concept once the value is attested, and stamps it.
attest:
	@test -n "$(C)" || { echo 'attest: name the computation and the number: make attest C=docs/computations/<name>.md CLAIMED=<value> P="tier=core" [WRITE=docs/metrics/<metric>.md]' >&2; exit 64; }
	@test -n "$(CLAIMED)" || { echo 'attest: say which number: make attest C=$(C) CLAIMED=<value>' >&2; exit 64; }
	@scripts/okf_bundle.py attest docs "$(C)" --receipt "$(or $(RECEIPT),evals/out/receipt.json)" --claimed "$(CLAIMED)" $(foreach parameter,$(P),--parameter $(parameter)) $(if $(WRITE),--write "$(WRITE)",)

# With a terminal, a question that the new version adds is asked. Without one (an agent, a script)
# copier cannot ask, so the question takes its default, and this says so.
kit-update:
	@command -v copier >/dev/null 2>&1 || { echo "kit-update: copier is not installed. Install it with:  uv tool install copier" >&2; exit 3; }
	@if [ -t 0 ]; then \
		copier update --skip-answered; \
	else \
		echo "kit-update: no terminal, so a question this version adds takes its default. To answer it yourself, run in a terminal:  copier update"; \
		copier update --skip-answered --defaults; \
	fi





