/**
 * The audit's data-quality profile of Link Cleaner's rule data (docs/audit/data-quality.md).
 *
 * Link Cleaner has no dataset; its data is the list of parameter names it removes. This profile
 * reads the candidate list that docs/PLAN.md (Phase 2) names, and reports, offline and in well
 * under a second:
 *
 *   1. the entries `declarativeNetRequest` cannot express as written (a `*` pattern: removeParams
 *      matches exact names only, as docs/audit/probes/p02-semantics.mjs shows in Chromium);
 *   2. the candidate names that collide with a documented functional parameter;
 *   3. a must-not-touch corpus and a tracked corpus run through a model of Chromium's removeParams
 *      (exact, case-sensitive names; a valueless key gains `=` when anything is removed), so each
 *      URL the list would change or leave dirty is named.
 *
 * The model is not Chromium: the probes under docs/audit/probes/ are the evidence for its rules.
 *
 * Run: node docs/audit/rule_data_profile.mjs        (exit 0; the report is on stdout)
 */

/** The global names docs/PLAN.md Phase 2 lists, as written there (patterns kept as patterns). */
const plannedGlobalNames = [
  "utm_*", "fbclid", "gclid", "dclid", "gbraid", "wbraid", "msclkid", "mc_cid", "mc_eid",
  "igshid", "_hsenc", "_hsmi", "yclid", "oly_*", "vero_*",
];

/** The per-host names docs/PLAN.md Phase 2 lists, by the host they are meant for. */
const plannedPerHostNames = {
  "amazon.*": ["ref_", "pd_rd_*"],
  "youtube.com": ["si"],
  "spotify.com": ["si"],
};

/** The utm_ names Google Analytics documents (support.google.com/analytics/answer/10917952). */
const documentedUtmNames = [
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id",
  "utm_source_platform", "utm_creative_format", "utm_marketing_tactic",
];

/**
 * Parameter names that carry function somewhere, each with where and the source that says so.
 * None may ever be on the global list; some are on the per-host list for another host.
 */
const functionalNames = [
  { name: "ref", where: "GitHub REST API contents, ?ref=<branch>", source: "https://docs.github.com/en/rest/repos/contents" },
  { name: "code", where: "OAuth 2.0 authorization response", source: "RFC 6749 section 4.1.2" },
  { name: "state", where: "OAuth 2.0 authorization response", source: "RFC 6749 section 4.1.2" },
  { name: "s", where: "WordPress search, /?s=<keyword>", source: "https://developer.wordpress.org/reference/classes/wp_query/" },
  { name: "t", where: "YouTube start time on a shared link", source: "docs/PLAN.md Phase 5 (the owner's example)" },
  { name: "start", where: "YouTube embed start time", source: "https://support.google.com/youtube/answer/171780" },
  { name: "id", where: "most sites' object ids", source: "generic" },
  { name: "q", where: "search queries, and the target of google.com/url", source: "generic" },
];

/** URLs that must reach the server byte for byte (the must-not-touch corpus's first cut). */
const mustNotTouch = [
  "https://api.github.com/repos/o/r/contents/README.md?ref=main",
  "https://app.example/callback?code=abc123&state=xyz",
  "https://blog.example/?s=utm_source",
  "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90",
  "https://login.example/?next=%2Fhome%3Futm_source%3Dnews",
  "https://shop.example/item?id=7&color=red#reviews",
  "https://files.example/doc.pdf?X-Amz-Signature=abc&X-Amz-Expires=300",
  "https://search.example/find?q=gclid+meaning",
];

/** Tracked URLs and the clean URL each must become. */
const tracked = [
  ["https://ex.com/a?utm_source=x&id=7", "https://ex.com/a?id=7"],
  ["https://ex.com/a?utm_medium=email&id=7", "https://ex.com/a?id=7"],
  ["https://ex.com/a?utm_source_platform=x&utm_id=1", "https://ex.com/a"],
  ["https://ex.com/a?fbclid=IwAR0&gclid=Cj0&id=7", "https://ex.com/a?id=7"],
  ["https://ex.com/a?UTM_SOURCE=x&id=7", "https://ex.com/a?id=7"],
  ["https://ex.com/a?oly_enc_id=1&vero_id=2&id=7", "https://ex.com/a?id=7"],
  ["https://ex.com/a?flag&utm_source=x", "https://ex.com/a?flag"],
];

/**
 * Model Chromium's queryTransform.removeParams on one URL: split the query on `&`, drop each pair
 * whose raw name equals a listed name, and, when anything was dropped, write `name=` for a
 * valueless key. Untouched URLs come back as given.
 *
 * @param {string} urlText - The URL as typed or clicked.
 * @param {ReadonlySet<string>} exactNames - The exact names a rule removes.
 * @returns {string} The URL the server would see.
 */
function modelRemoveParams(urlText, exactNames) {
  const hashIndex = urlText.indexOf("#");
  const withoutFragment = hashIndex === -1 ? urlText : urlText.slice(0, hashIndex);
  const fragment = hashIndex === -1 ? "" : urlText.slice(hashIndex);
  const queryIndex = withoutFragment.indexOf("?");
  if (queryIndex === -1) {
    return urlText;
  }
  const beforeQuery = withoutFragment.slice(0, queryIndex);
  const pairs = withoutFragment.slice(queryIndex + 1).split("&");
  const keptPairs = pairs.filter((pair) => !exactNames.has(pair.split("=")[0] ?? ""));
  if (keptPairs.length === pairs.length) {
    return urlText;
  }
  const serializedPairs = keptPairs.map((pair) => (pair.includes("=") ? pair : `${pair}=`));
  const query = serializedPairs.length === 0 ? "" : `?${serializedPairs.join("&")}`;
  return `${beforeQuery}${query}${fragment}`;
}

const patternEntries = [...plannedGlobalNames, ...Object.values(plannedPerHostNames).flat()].filter(
  (name) => name.includes("*"),
);
const exactGlobalAsWritten = new Set(plannedGlobalNames.filter((name) => !name.includes("*")));
const exactGlobalExpanded = new Set([...exactGlobalAsWritten, ...documentedUtmNames]);
const functionalNameSet = new Set(functionalNames.map((entry) => entry.name));
const globalCollisions = [...exactGlobalExpanded].filter((name) => functionalNameSet.has(name));
const perHostCollisions = Object.entries(plannedPerHostNames).flatMap(([host, names]) =>
  names.filter((name) => functionalNameSet.has(name)).map((name) => `${host}:${name}`),
);
const mustNotTouchChanged = mustNotTouch.filter(
  (url) => modelRemoveParams(url, exactGlobalExpanded) !== url,
);
const trackedResults = tracked.map(([input, expected]) => {
  const asWritten = modelRemoveParams(input, exactGlobalAsWritten);
  const expanded = modelRemoveParams(input, exactGlobalExpanded);
  return { input, expected, asWritten, expanded };
});
const leftDirtyAsWritten = trackedResults.filter((result) => result.asWritten !== result.expected);
const leftDirtyExpanded = trackedResults.filter((result) => result.expanded !== result.expected);

const report = {
  planned_global_entries: plannedGlobalNames.length,
  planned_per_host_entries: Object.values(plannedPerHostNames).flat().length,
  pattern_entries_dnr_cannot_express: patternEntries,
  documented_utm_names: documentedUtmNames.length,
  exact_global_names_after_utm_expansion: exactGlobalExpanded.size,
  functional_names_checked: functionalNames.length,
  global_collisions_with_functional_names: globalCollisions,
  per_host_collisions_with_functional_names: perHostCollisions,
  must_not_touch_urls: mustNotTouch.length,
  must_not_touch_changed: mustNotTouchChanged,
  tracked_urls: tracked.length,
  tracked_left_wrong_with_list_as_written: leftDirtyAsWritten.map((r) => `${r.input} -> ${r.asWritten}`),
  tracked_left_wrong_after_utm_expansion: leftDirtyExpanded.map((r) => `${r.input} -> ${r.expanded}`),
};
console.log(JSON.stringify(report, null, 2));
