# History

What changed in this project and why, newest first. A commit shows the difference; an entry here
gives the reason. The `handoff` skill adds to it at every checkpoint, and the `write-okf-concept`
skill has the format.

## 2026-11-01
* **Personas drafted (gate 2): the owner, three store users from URL Cleaner's reviews, three refused, six use cases.** The owner asked that the personas read URL Cleaner's reviews and that Link Cleaner do what it does not; each secondary persona marks one edge of the extension's own trust boundary (site access, settings storage, the explicit copy), since there are no accounts or roles, and fields the inputs do not answer carry a labelled assumption for the owner's review.
* **Audit drafted (gate 1): the extension platforms, the stores and the dependencies.** Link Cleaner has no system of its own, so nine Chromium probes, a rule-data profile, MDN's compatibility data and the stores' pages were read instead; they show that redirect rules must share one dynamic ruleset for exemptions to hold, that the plan's pattern entries remove nothing, that Firefox lacks the popup's planned APIs, and that both stores ask for disclosures the plan did not have.
* **Kickoff: the plan, the adjusted ladder and the deliverables.** The owner ran /kickoff BRIEF.md and chose our own rule list, publishing, Chrome and Firefox, and esbuild; they asked that the personas read URL Cleaner's reviews and that Link Cleaner do what URL Cleaner does not, so the plan adds a clean address bar, a popup that lists what was removed, and per-site parameter exemptions. The ladder drops write-evals for vitest corpus tables: there is no Python layer and no model call.
