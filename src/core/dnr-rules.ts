/**
 * The rule builder: turns the rule data into the dynamic declarativeNetRequest rules the
 * background writes. Every redirect rule is dynamic and lives in one ruleset, because a second
 * ruleset would re-apply its own removals after a redirect and undo a kept parameter
 * (ARCHITECTURE.md, AD-01 and AD-02).
 */

import type { HostTrackingRule, TrackingRuleData } from "../rules/data.ts";

/** The id of the global redirect rule; host rules take the ids after it. */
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
  excludedHosts: readonly string[] = [],
): chrome.declarativeNetRequest.Rule {
  const excludedCondition =
    excludedHosts.length === 0 ? {} : { excludedRequestDomains: [...excludedHosts] };
  return {
    id: globalRedirectRuleId,
    priority: globalRedirectRulePriority,
    action: {
      type: "redirect",
      redirect: { transform: { queryTransform: { removeParams: [...trackingParameterNames] } } },
    },
    condition: { resourceTypes: ["main_frame", "sub_frame"], ...excludedCondition },
  };
}

/**
 * Build one host's rule: the global names and the host's own, on that host and its subdomains,
 * ranked above the global rule and above any less specific host (ARCHITECTURE.md, AD-02).
 */
function buildHostRedirectRule(
  hostRule: HostTrackingRule,
  globalNames: readonly string[],
  ruleId: number,
): chrome.declarativeNetRequest.Rule {
  const hostLabelCount = hostRule.host.split(".").length;
  const hostNames = hostRule.parameters.map((parameter) => parameter.name);
  return {
    id: ruleId,
    priority: globalRedirectRulePriority + hostLabelCount,
    action: {
      type: "redirect",
      redirect: { transform: { queryTransform: { removeParams: [...globalNames, ...hostNames] } } },
    },
    condition: { resourceTypes: ["main_frame", "sub_frame"], requestDomains: [hostRule.host] },
  };
}

/**
 * Build every redirect rule from the rule data: the global rule, which skips each host that has
 * its own rule, then one rule per host carrying its whole list. All go into one dynamic ruleset.
 *
 * @param ruleData - The whole rule data.
 * @returns The rules, ready for `updateDynamicRules`.
 */
export function buildRedirectRules(
  ruleData: TrackingRuleData,
): chrome.declarativeNetRequest.Rule[] {
  const globalNames = ruleData.globalParameters.map((parameter) => parameter.name);
  const hostsWithOwnRules = ruleData.hostRules.map((hostRule) => hostRule.host);
  const globalRule = buildGlobalRedirectRule(globalNames, hostsWithOwnRules);
  const hostRedirectRules = ruleData.hostRules.map((hostRule, hostIndex) =>
    buildHostRedirectRule(hostRule, globalNames, globalRedirectRuleId + 1 + hostIndex),
  );
  return [globalRule, ...hostRedirectRules];
}
