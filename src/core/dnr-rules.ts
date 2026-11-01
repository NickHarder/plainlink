/**
 * The rule builder: turns the rule data into the dynamic declarativeNetRequest rules the
 * background writes. Every redirect rule is dynamic and lives in one ruleset, because a second
 * ruleset would re-apply its own removals after a redirect and undo a kept parameter
 * (ARCHITECTURE.md, AD-01 and AD-02).
 */

/** The id of the global redirect rule; per-host rules arrive with Phase 2 and take other ids. */
export const globalRedirectRuleId = 1;

/** The lowest priority: any per-host rule outranks the global one. */
const globalRedirectRulePriority = 1;

/**
 * Build the global rule: on page and frame navigations, remove every name in the list.
 *
 * @param trackingParameterNames - The exact names to remove on every site.
 * @returns The rule, ready for `updateDynamicRules`.
 */
export function buildGlobalRedirectRule(
  trackingParameterNames: readonly string[],
): chrome.declarativeNetRequest.Rule {
  return {
    id: globalRedirectRuleId,
    priority: globalRedirectRulePriority,
    action: {
      type: "redirect",
      redirect: { transform: { queryTransform: { removeParams: [...trackingParameterNames] } } },
    },
    condition: { resourceTypes: ["main_frame", "sub_frame"] },
  };
}
