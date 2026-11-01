---
name: apply-review
description: Carries a review the owner saved from the dashboard (a concept of type Review under docs/reviews/) into the documents it judges, and answers each verdict in it. An approve verdict becomes the concept's approval only through the review, with the hash of the text the owner saw; an edit is the owner's words, verbatim; a refusal goes to the document's cut list with the owner's reason; a rethink is redrafted in place from the angle the owner named; an ask is answered and changes no document. Use when a review under docs/reviews/ has verdicts without answers (the bundle check notes it), or when the owner names a review.
metadata:
  version: "1.4.4"
---

# Apply a review

The owner judged the bundle's items on the dashboard (`make review`) and saved the review under
`docs/reviews/`: one verdict for each item, `approve`, `edit`, `refuse`, `rethink` or `ask`, with
the hash of the concept as the owner saw it. This skill carries each verdict into the documents and
writes an answer under it. The review is the owner's record: never change a verdict, only add
answers.

An item is what the page showed as one: a heading that defines an id with its text (`UC-01`,
`[SEC-01]`), a section's own prose with its heading (`summary`), one row of a table under its
header (`deviation-register/DV-01`, `deliverables/a-deploy`), one decision block
(`trust-boundaries/decision-1`), a metric's whole card (`docs/metrics/NS-01.md`) or a decision's
record. The item's name says which; `make review` shows each with its line.

## Read it

1. `make docs-index` first: a review the owner dropped into the folder is unlisted until then, and
   the gate says so. Then `make gate-lint` notes every review with verdicts that have no answer.
   Take the newest, or the one the owner named, and read each concept it judges.
2. `scripts/okf_bundle.py review-plan docs <review>` groups the verdicts by concept, says which
   are answered, and prints the exact `make docs-approve` command for a concept whose every item
   has an `approve` verdict while its text is still the one the owner saw; an item not judged, or
   one edit, refusal or rethink, leaves the approval to the next round, and the plan says so.

## For each verdict

- **approve.** Nothing to write in the document. When every item of the concept has an `approve`
  verdict and the gate is green: `make docs-approve DOC=<file> REVIEW=<review>`. The command
  refuses a review that is not the owner's, one that does not approve every item of the file, and
  a text that changed since the owner saw it; say which, and leave the approval to the next round.
- **edit.** Replace the item's text with the owner's `text`, verbatim, keeping the heading's id.
  For a row, the owner's text is the row under its table's header: the row line changes, the
  header stays. Set the concept's `generated` to you and now (`make docs-touch DOC=<file>`).
- **refuse.** Take the item out (a row leaves its table; a decision block leaves its section; a
  metric's card or a decision's record is deleted and unlinked), and put one line for it, with the
  owner's note as the reason, in the document's own place for cuts: "Considered and cut" in
  `docs/USERS.md`, "Considered and rejected" in `docs/KEY_METRICS.md`, the deviation register or
  "Not built" in `docs/ARCHITECTURE.md`, "Not doing" in `docs/PLAN.md`, a deferral in
  `docs/AUDIT.md`, `Met differently` in `docs/DELIVERABLES.md`. Then
  `scripts/okf_bundle.py named docs <id>` lists every file and line that names the item's id, in
  the bundle and the suite; cut or rewrite each with the same reason, so that no id dangles. Where
  that would change what another document means, stop and say which. The gate holds an answered
  refusal to its quote: the owner's reason must be in the concept as written, and an answered
  edit's text too.
- **rethink.** Redraft the item in place, from the angle the owner's note names, and change
  nothing else in the document. Never the whole skill again: the rest of the document is as the
  owner judged it, and the hook before a skill run would ask.
- **ask.** The owner's question before a verdict: change no document. The note is the question;
  the `text`, when there is one, is the revision the owner has in mind, a draft, never applied.
  Answer it from the documents and the code, in a few lines of Markdown, and say plainly where
  the draft would break something (an id another document names, a metric's source); the
  revision stays the owner's to submit as an edit on the next page, which shows your answer
  under the item and puts the draft back in the editor. The concept's approval waits. When the
  owner pasted the same questions into the session from "Copy the questions", the answer given
  in the chat is the one recorded here.

An eval case (`evals/cases/`, on the page when the suite is on) is judged whole, by its path from
the project's root: a refusal deletes the case and its recording; an edit writes the owner's text as
the case's YAML, which the loader holds (`make gate`); a rethink redrafts it from the angle. A core
expectation that changes gets its `history` entry, as `write-evals` requires.

## Then

1. `make docs-index`, then `make gate`: green before anything else.
2. Commit the documents: `docs: carry out the review of <date>`.
3. One answer for each verdict, which `scripts/okf_bundle.py answer docs <review> --concept
   "<path>" --item <item> --done "<one line>" --commit <that commit's short sha>` writes twice: the
   entry `{ concept, item, done, commit, at }` under `answers` in the frontmatter, and the line
   under `# Answers` in the body, the ids in backticks. An ask's answer says `--done answered` and
   carries the reply as `--answer "<Markdown>"`, written into the entry as `answer: "<Markdown>"`,
   which the command and the gate require, and leaves
   `--commit` out when no document changed. The review's `generated` stays the owner's.
4. One line in `docs/log.md` (`make docs-log ENTRY="<entry>"`), `make docs-index`, a
   second commit for the answers and the log.
5. Say, in a few lines, what was approved, applied, cut and redrafted, each question and its
   answer, and what waits: an approval left for the next round, a refusal that would change
   another document, a text that moved. With only asks to answer, step 2's commit is skipped.

## Rules

- Approve only through the command with `REVIEW=`, never by hand, and never a review you wrote.
- The owner's words are applied as written. A refusal's reason and a rethink's angle are quoted
  in the document where they land.
- A verdict on an item that is no longer there is answered as such, and changes nothing.
