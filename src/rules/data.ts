/**
 * The rule data: the tracking parameter names Link Cleaner removes. The browser's rule engine, the
 * popup and the copied link all read this one list, so they cannot drift. Names are matched
 * exactly and case-sensitively, as the browser matches them: never a wildcard (ARCHITECTURE.md,
 * DV-04).
 */

/** Names removed on every site. Phase 2 grows this list, each entry with its corpus case. */
export const globalTrackingParameterNames: readonly string[] = ["utm_source"];
