/**
 * The rule builder: turns the rule data into the dynamic declarativeNetRequest rules the
 * background writes. Every redirect rule is dynamic and lives in one ruleset, because a second
 * ruleset would re-apply its own removals after a redirect and undo a kept parameter
 * (ARCHITECTURE.md, AD-01 and AD-02).
 */

import type { TrackingRuleData } from "../rules/data.ts";
import { defaultPreferences, type Preferences } from "./preferences.ts";
import { defaultSiteSettings, type SiteSettings } from "./settings.ts";
import {
  type EffectiveHostRule,
  effectiveHostRules,
  globalNamesWith,
  hostSpecificity,
} from "./site-rules.ts";

/** The id of the global redirect rule; host rules take the ids after it. */
export const globalRedirectRuleId = 1;

/** The id of the one allow rule that holds every site turned off. */
export const siteOffRuleId = 1_000_000;

/** Above every redirect: a site turned off is never cleaned (ARCHITECTURE.md, AD-02). */
const siteOffRulePriority = 1_000;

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
 * Build one host's rule: the names removed there, on that host and its subdomains, ranked above
 * the global rule and above any less specific host (ARCHITECTURE.md, AD-02).
 */
function buildHostRedirectRule(
  hostRule: EffectiveHostRule,
  ruleId: number,
): chrome.declarativeNetRequest.Rule {
  return {
    id: ruleId,
    priority: globalRedirectRulePriority + hostSpecificity(hostRule.host),
    action: {
      type: "redirect",
      redirect: { transform: { queryTransform: { removeParams: [...hostRule.removedNames] } } },
    },
    condition: { resourceTypes: ["main_frame", "sub_frame"], requestDomains: [hostRule.host] },
  };
}

/**
 * Build every redirect rule: the global rule, which skips each host that has its own rule, then
 * one rule per host carrying its whole list. All go into one dynamic ruleset, so a kept name is
 * never removed again by another ruleset after the redirect (DV-02).
 *
 * @param ruleData - The whole rule data.
 * @param siteSettings - The user's settings, whose kept names make host rules; none by default.
 * @returns The rules, ready for `updateDynamicRules`.
 */
export function buildRedirectRules(
  ruleData: TrackingRuleData,
  siteSettings: SiteSettings = defaultSiteSettings,
): chrome.declarativeNetRequest.Rule[] {
  const globalNames = globalNamesWith(ruleData, siteSettings);
  const hostRules = effectiveHostRules(ruleData, siteSettings);
  const globalRule = buildGlobalRedirectRule(
    globalNames,
    hostRules.map((hostRule) => hostRule.host),
  );
  const hostRedirectRules = hostRules.map((hostRule, hostIndex) =>
    buildHostRedirectRule(hostRule, globalRedirectRuleId + 1 + hostIndex),
  );
  return [globalRule, ...hostRedirectRules];
}

/**
 * Build the whole dynamic ruleset: the redirect rules, and an allow rule for the sites turned off;
 * nothing at all while the user has paused cleaning everywhere.
 *
 * @param ruleData - The whole rule data.
 * @param siteSettings - The user's validated settings.
 * @param preferences - The user's preferences; cleaning on by default.
 * @returns The rules, ready for `updateDynamicRules`.
 */
export function buildDynamicRules(
  ruleData: TrackingRuleData,
  siteSettings: SiteSettings,
  preferences: Preferences = defaultPreferences,
): chrome.declarativeNetRequest.Rule[] {
  if (preferences.isPaused) {
    return [];
  }
  const redirectRules = buildRedirectRules(ruleData, siteSettings);
  if (siteSettings.disabledHosts.length === 0) {
    return redirectRules;
  }
  const siteOffRule: chrome.declarativeNetRequest.Rule = {
    id: siteOffRuleId,
    priority: siteOffRulePriority,
    action: { type: "allow" },
    condition: {
      resourceTypes: ["main_frame", "sub_frame"],
      requestDomains: [...siteSettings.disabledHosts],
    },
  };
  return [...redirectRules, siteOffRule];
}
