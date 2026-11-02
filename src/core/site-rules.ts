/**
 * The names removed on each host, worked out once from the rule data and the user's settings, so
 * the browser's rules (dnr-rules.ts) and the core (clean-url.ts) cannot disagree. A host gets a
 * rule of its own when the data names it or the user kept a name on it; the most specific such
 * host covering a URL decides, as the highest-priority redirect rule does (ARCHITECTURE.md, AD-02).
 */
import type { TrackingRuleData } from "../rules/data.ts";
import { isOnSite, keptParameterNamesOn, type SiteSettings } from "./settings.ts";

/** One host with a rule of its own, and the exact names removed there. */
export interface EffectiveHostRule {
  readonly host: string;
  readonly removedNames: readonly string[];
}

/**
 * The names removed on every site: the data's, then the user's own (UC-07), each once.
 *
 * @param ruleData - The whole rule data.
 * @param siteSettings - The user's validated settings.
 * @returns The global names.
 */
export function globalNamesWith(ruleData: TrackingRuleData, siteSettings: SiteSettings): string[] {
  return [
    ...new Set([
      ...ruleData.globalParameters.map((parameter) => parameter.name),
      ...siteSettings.customParameters,
    ]),
  ];
}

/** How specific a host is: the number of its labels. */
export function hostSpecificity(host: string): number {
  return host.split(".").length;
}

/** The most specific of the hosts that cover a hostname, if any. */
function mostSpecificCoveringHost(hostname: string, hosts: readonly string[]): string | undefined {
  return hosts
    .filter((host) => isOnSite(hostname, host))
    .toSorted((left, right) => hostSpecificity(right) - hostSpecificity(left))[0];
}

/** The global names, then the data's names for the host, without the names kept there. */
function removedNamesForRuleHost(
  ruleHost: string,
  ruleData: TrackingRuleData,
  siteSettings: SiteSettings,
): string[] {
  const globalNames = globalNamesWith(ruleData, siteSettings);
  const dataHost = mostSpecificCoveringHost(
    ruleHost,
    ruleData.hostRules.map((hostRule) => hostRule.host),
  );
  const dataHostNames =
    ruleData.hostRules
      .find((hostRule) => hostRule.host === dataHost)
      ?.parameters.map((parameter) => parameter.name) ?? [];
  const keptNames = new Set(keptParameterNamesOn(siteSettings, ruleHost));
  return [...new Set([...globalNames, ...dataHostNames])].filter((name) => !keptNames.has(name));
}

/**
 * Every host with a rule of its own, and the names removed there.
 *
 * @param ruleData - The whole rule data.
 * @param siteSettings - The user's validated settings.
 * @returns One entry per host, in the data's order, then the settings'.
 */
export function effectiveHostRules(
  ruleData: TrackingRuleData,
  siteSettings: SiteSettings,
): EffectiveHostRule[] {
  const ruleHosts = [
    ...new Set([
      ...ruleData.hostRules.map((hostRule) => hostRule.host),
      ...Object.keys(siteSettings.keptParameters),
    ]),
  ];
  return ruleHosts.map((ruleHost) => ({
    host: ruleHost,
    removedNames: removedNamesForRuleHost(ruleHost, ruleData, siteSettings),
  }));
}

/**
 * The names removed for a hostname: those of the most specific host rule covering it, or the
 * global names.
 */
export function removedNamesForHostname(
  hostname: string,
  ruleData: TrackingRuleData,
  siteSettings: SiteSettings,
): readonly string[] {
  const hostRules = effectiveHostRules(ruleData, siteSettings);
  const ruleHost = mostSpecificCoveringHost(
    hostname,
    hostRules.map((hostRule) => hostRule.host),
  );
  const matchingRule = hostRules.find((hostRule) => hostRule.host === ruleHost);
  return matchingRule?.removedNames ?? globalNamesWith(ruleData, siteSettings);
}
