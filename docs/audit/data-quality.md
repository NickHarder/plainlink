---
type: Audit Area
title: "Audit, data quality: the rule data, and the parameters that look like tracking but are not"
description: The data-quality findings of the audit, on the parameter list Link Cleaner removes rather than a dataset, from a committed profile script and the Chromium probes of how removeParams matches and rewrites a query.
tags: [audit, data-quality]
status: stable
generated: { by: claude-code/claude-opus-5-5, at: 2026-11-01T20:25:00Z }
sources:
  - id: profile
    resource: rule_data_profile.mjs
    title: The rule-data profile script
  - id: probes
    resource: probes/harness.mjs
    title: The audit's Chromium probe harness (Playwright 1.63, Chrome for Testing 153)
  - id: ga-utm
    resource: https://support.google.com/analytics/answer/10917952
    title: Google Analytics, the URL builder's utm_ parameters
  - id: github-ref
    resource: https://docs.github.com/en/rest/repos/contents
    title: GitHub REST API, repository contents, the ref query parameter
  - id: rfc6749
    resource: https://www.rfc-editor.org/rfc/rfc6749.txt
    title: RFC 6749, OAuth 2.0, section 4.1.2
  - id: wp-query
    resource: https://developer.wordpress.org/reference/classes/wp_query/
    title: WordPress WP_Query, the s search parameter
  - id: plan
    resource: /PLAN.md
verified:
  - { by: human:nickharder, at: 2026-11-01T20:50:12Z }
approved_sha256: 771fac57a947f9983c4d1360cad38fadc34bf9fc80bc100b937ee433f8b5c8d5
---

# Data quality

Link Cleaner has no dataset, no rows and no dates, so null rates, orphans and date sanity do not
apply. Its data is the list of parameter names it removes, and the quality question is the one
the brief's invariant asks: does the list remove what tracks, and never what a page needs?

The profile is `docs/audit/rule_data_profile.mjs`[^profile]: `node docs/audit/rule_data_profile.mjs`,
offline, about 30 ms. It reads the candidate list of the plan's Phase 2[^plan] and runs a
must-not-touch corpus and a tracked corpus through a model of Chromium's `removeParams`. The model's
rules (exact names, case-sensitive, a valueless key gains `=`) come from `p02-semantics.mjs`[^probes],
which ran in Chromium; the model is not the browser, and Phase 2's browser test is.

## Probes asked

- Confirm whether `removeParams` matches patterns, case variants and encoded names.
- Confirm the rest of the query reaches the server byte for byte.
- Confirm none of the plan's names is functional on a site that matters, from a documented source.
- Confirm a tracking-looking value inside another parameter is left alone.

## Findings

### [DQ-01] Four of the plan's entries are patterns, and DNR removes exact names only
- **Severity:** high
- **Location:** `docs/PLAN.md` Phase 2 (`utm_*`, `oly_*`, `vero_*`, `pd_rd_*`); `docs/audit/probes/p02-semantics.mjs`
- **Reproduction:** `p02-semantics.mjs` with `removeParams: ["utm_source", "utm_*", "fbclid"]`:
  `/a?utm_medium=x&id=7` reached the server unchanged. `node docs/audit/rule_data_profile.mjs`:
  `pattern_entries_dnr_cannot_express: ["utm_*","oly_*","vero_*","pd_rd_*"]`; with the list as
  written, 6 of 7 tracked URLs stay wrong, `utm_source` itself among them; after writing out the
  9 `utm_` names Google Analytics documents[^ga-utm] (21 exact global names), 3 stay wrong.
- **Impact on the project:** a list copied from the plan into `removeParams` leaves the most
  common tracking parameters in place: URL Cleaner's "fails to get rid of UTM".
- **Mitigation:** `src/rules/data.ts` holds exact names only, and a rule test fails on a `*`. The
  `utm_` family is written out from Google's list; `oly_`, `vero_` and `pd_rd_` stay out until
  their exact names have a documented source and a corpus case each (the owner's "every entry
  tested"). `cleanUrl` may match a prefix; DNR cannot, so the two must not differ.

### [DQ-02] A case variant or an encoded name is not removed
- **Severity:** medium
- **Location:** `docs/audit/probes/p02-semantics.mjs`
- **Reproduction:** `/a?UTM_SOURCE=x&id=7` and `/a?utm%5Fsource=x&id=7` both reached the server
  unchanged. The profile lists `https://ex.com/a?UTM_SOURCE=x&id=7` among the URLs that stay dirty.
  In Node, `node -e 'const u=new URL("https://ex.com/a?utm%5Fsource=x&id=7&f&utm_source=y");
  u.searchParams.delete("utm_source"); console.log(u.href)'` prints `https://ex.com/a?id=7&f=`:
  the decoding API removes the encoded name that DNR keeps.
- **Impact on the project:** `cleanUrl` written with `URLSearchParams` decodes `utm%5Fsource` and
  would remove it; DNR would not. The popup, the copied link and the address bar would then
  disagree.
- **Mitigation:** `cleanUrl` compares the raw, undecoded name, case-sensitively, as DNR does. The
  corpus holds both cases as "left as is"; listing upper-case variants is a later choice, with
  its corpus case.

### [DQ-03] When DNR removes something, a valueless key gains `=` and a `;` pair goes whole
- **Severity:** medium
- **Location:** `docs/audit/probes/p02-semantics.mjs`
- **Reproduction:** `/a?q=a+b&x=%2F%3F%26&e=&f&utm_source=x&z=%E2%82%AC` → the server saw
  `/a?q=a+b&x=%2F%3F%26&e=&f=&z=%E2%82%AC`: every other byte kept, `f` became `f=`.
  `/a?id=1&fbclid=abc;k=v` → `/a?id=1`: `k=v` went with `fbclid`. A URL with no listed name is
  not rewritten at all.
- **Impact on the project:** "a cleaned URL never changes where the page goes" holds for the
  parameters kept, except a valueless key, which a server may treat apart from an empty one, and
  pairs joined with `;`.
- **Mitigation:** `cleanUrl` reproduces both behaviours, so its output is the URL the server sees,
  and the corpus has one case of each. The must-not-touch corpus asserts byte for byte only for
  URLs carrying no listed name.

### [DQ-04] No planned global name is functional on a documented site, and values are left alone
- **Severity:** info
- **Location:** `docs/audit/rule_data_profile.mjs` (`functionalNames`, `mustNotTouch`)
- **Reproduction:** `node docs/audit/rule_data_profile.mjs` →
  `global_collisions_with_functional_names: []`, `per_host_collisions_with_functional_names: []`,
  `must_not_touch_changed: []` over 8 URLs: GitHub's `?ref=main`[^github-ref], OAuth `code` and
  `state`[^rfc6749], WordPress `?s=`[^wp-query], YouTube `&t=90`, an encoded `next=` holding
  `utm_source`, a fragment, a signed S3 URL, `q=gclid+meaning`. In Chromium (`p02`),
  `/a?next=%2Fb%3Futm_source%3Dx&id=2` reached the server unchanged.
- **Impact on the project:** the risk is in names added later: `ref`, `t`, `s`, `code`, `state`,
  `q` and `id` look generic and are functional.
- **Mitigation:** the profile's functional names become a must-not-touch corpus case each, and a
  rule test fails if any of them is ever added to the global list.

[^profile]: The rule-data profile script, [rule_data_profile.mjs](rule_data_profile.mjs).
[^probes]: The audit's Chromium probe harness, [probes/harness.mjs](probes/harness.mjs).
[^ga-utm]: Google Analytics, the URL builder's `utm_` parameters, read 2026-11-01.
[^github-ref]: GitHub REST API, repository contents, read 2026-11-01.
[^rfc6749]: RFC 6749, section 4.1.2, the authorization response.
[^wp-query]: WordPress `WP_Query`, the `s` parameter, read 2026-11-01.
[^plan]: [PLAN.md](../PLAN.md), Phase 2.
