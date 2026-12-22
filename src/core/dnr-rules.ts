/**
 * The rule builder: turns the rule data into the dynamic declarativeNetRequest rules the
 * background writes. Every redirect rule is dynamic and lives in one ruleset, because a second
 * ruleset would re-apply its own removals after a redirect and undo a kept parameter
 * (ARCHITECTURE.md, AD-01 and AD-02).
 */

import { addressCollectors } from "../rules/address-collectors.ts";
import type { TrackingRuleData } from "../rules/data.ts";
import { cappedReferrerPolicy, leakyReferrerPolicies } from "./link-privacy.ts";
import { reportResourceTypes, untrimmedReportPattern } from "./page-address.ts";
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

/** The id of the allow rule that holds every site turned off. */
export const siteOffRuleId = 1_000_000;

/** The id of the allow rule for the frames inside a site turned off, whoever serves them. */
export const framesOfSitesOffRuleId = 1_000_001;

/** The id of the rule that caps a page's referrer policy. */
export const referrerCapRuleId = 900_000;

/** The first id of the rules that trim the page's address in trackers' reports; one each. */
const firstReportTrimRuleId = 800_000;

/** The id of the allow rule for the reports sent from a site turned off. */
export const reportsOfSitesOffRuleId = 1_000_002;

/** The first id of the allow rules for addresses left whole; one each. */
const firstLeftWholeRuleId = 900_001;

/** Above every redirect and below a site turned off. */
const leftWholeRulePriority = 900;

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

/** The kinds of request the cleaning rules apply to: pages and frames. */
const navigationResourceTypes: chrome.declarativeNetRequest.RuleCondition["resourceTypes"] = [
  "main_frame",
  "sub_frame",
];

/** Build one allow rule per kind of address nothing is removed from. */
function buildLeftWholeRules(ruleData: TrackingRuleData): chrome.declarativeNetRequest.Rule[] {
  return (ruleData.addressesLeftWhole ?? []).map(({ pattern }, patternIndex) => ({
    id: firstLeftWholeRuleId + patternIndex,
    priority: leftWholeRulePriority,
    action: { type: "allow" },
    condition: { resourceTypes: navigationResourceTypes, regexFilter: pattern },
  }));
}

/**
 * The rule that caps the referrer policy a page's own header asks for, when it would send the full
 * address to other sites: they get the page's origin instead (AD-10). A page with a stricter
 * policy, or none, is not matched, so nothing is ever loosened.
 */
const referrerCapRule: chrome.declarativeNetRequest.Rule = {
  id: referrerCapRuleId,
  priority: globalRedirectRulePriority,
  action: {
    type: "modifyHeaders",
    responseHeaders: [{ header: "referrer-policy", operation: "set", value: cappedReferrerPolicy }],
  },
  condition: {
    resourceTypes: navigationResourceTypes,
    responseHeaders: [{ header: "referrer-policy", values: [...leakyReferrerPolicies] }],
  },
};

/** Build one rule per tracker that cuts the page's address in its reports to the site (AD-16). */
function buildReportTrimRules(): chrome.declarativeNetRequest.Rule[] {
  return addressCollectors.map((collector, collectorIndex) => ({
    id: firstReportTrimRuleId + collectorIndex,
    priority: globalRedirectRulePriority,
    action: { type: "redirect", redirect: { regexSubstitution: "\\1\\2" } },
    condition: {
      resourceTypes: [...reportResourceTypes],
      requestDomains: [...collector.hosts],
      // A company's own pages may use the same paths, and already know their own address.
      domainType: "thirdParty",
      regexFilter: untrimmedReportPattern(collector),
    },
  }));
}

/** Build the allow rules for the sites turned off: the sites, and what is inside them. */
function buildSiteOffRules(disabledHosts: readonly string[]): chrome.declarativeNetRequest.Rule[] {
  if (disabledHosts.length === 0) {
    return [];
  }
  return [
    {
      id: siteOffRuleId,
      priority: siteOffRulePriority,
      action: { type: "allow" },
      condition: { resourceTypes: navigationResourceTypes, requestDomains: [...disabledHosts] },
    },
    {
      id: framesOfSitesOffRuleId,
      priority: siteOffRulePriority,
      action: { type: "allow" },
      condition: { resourceTypes: ["sub_frame"], initiatorDomains: [...disabledHosts] },
    },
    {
      id: reportsOfSitesOffRuleId,
      priority: siteOffRulePriority,
      action: { type: "allow" },
      condition: {
        resourceTypes: [...reportResourceTypes],
        initiatorDomains: [...disabledHosts],
        requestDomains: addressCollectors.flatMap((collector) => collector.hosts),
      },
    },
  ];
}

/**
 * Build the whole dynamic ruleset: the redirect rules, the addresses left whole, the referrer cap,
 * the trims of trackers' reports and the allow rules for the sites turned off; nothing at all while the user has paused cleaning
 * everywhere.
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
  return preferences.isPaused
    ? []
    : [
        ...buildRedirectRules(ruleData, siteSettings),
        ...buildLeftWholeRules(ruleData),
        referrerCapRule,
        ...buildReportTrimRules(),
        ...buildSiteOffRules(siteSettings.disabledHosts),
      ];
}
