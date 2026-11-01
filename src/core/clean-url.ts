/**
 * `cleanUrl`, the pure core. It removes tracking parameters from a URL exactly as Chrome's
 * declarativeNetRequest `removeParams` does, byte for byte, so what the popup lists and what
 * "Copy clean link" copies match what the address bar shows (ARCHITECTURE.md, AD-03).
 */

import type { TrackingRuleData } from "../rules/data.ts";

/** A cleaned URL and the names that were removed from it, each once, in first-seen order. */
export interface CleanedUrl {
  readonly url: string;
  readonly removed: readonly string[];
}

/** The name of one raw query part: everything before its first `=`, undecoded. */
function parameterNameOf(queryPart: string): string {
  const equalsIndex = queryPart.indexOf("=");
  return equalsIndex === -1 ? queryPart : queryPart.slice(0, equalsIndex);
}

/** A bare name is written `name=` once anything was removed, as the browser rewrites it. */
function withExplicitValue(queryPart: string): string {
  return queryPart.includes("=") ? queryPart : `${queryPart}=`;
}

/**
 * Remove every query parameter whose raw name is in `trackingParameterNames`.
 *
 * The query is split on `&` only; names are compared undecoded and case-sensitively; the fragment
 * is kept. When nothing is removed, the input comes back unchanged.
 *
 * @param url - The URL as the browser would request it.
 * @param trackingParameterNames - The exact names to remove.
 * @returns The cleaned URL and the names removed from it.
 */
export function cleanUrl(url: string, trackingParameterNames: readonly string[]): CleanedUrl {
  const fragmentIndex = url.indexOf("#");
  const beforeFragment = fragmentIndex === -1 ? url : url.slice(0, fragmentIndex);
  const fragment = fragmentIndex === -1 ? "" : url.slice(fragmentIndex);
  const queryIndex = beforeFragment.indexOf("?");
  if (queryIndex === -1) {
    return { url, removed: [] };
  }
  const beforeQuery = beforeFragment.slice(0, queryIndex);
  const queryParts = beforeFragment.slice(queryIndex + 1).split("&");
  const trackingNameSet = new Set(trackingParameterNames);
  const removedNames = [
    ...new Set(queryParts.map(parameterNameOf).filter((name) => trackingNameSet.has(name))),
  ];
  if (removedNames.length === 0) {
    return { url, removed: [] };
  }
  const keptParts = queryParts
    .filter((queryPart) => !trackingNameSet.has(parameterNameOf(queryPart)))
    .map(withExplicitValue);
  const keptQuery = keptParts.length === 0 ? "" : `?${keptParts.join("&")}`;
  return { url: `${beforeQuery}${keptQuery}${fragment}`, removed: removedNames };
}

/** Say whether a hostname is the rule's host or one of its subdomains, as `requestDomains` matches. */
function isOnHost(hostname: string, ruleHost: string): boolean {
  return hostname === ruleHost || hostname.endsWith(`.${ruleHost}`);
}

/** The hostname of a URL, lower-cased as the browser compares it; empty when it does not parse. */
function hostnameOf(url: string): string {
  return URL.canParse(url) ? new URL(url).hostname : "";
}

/**
 * The names the browser removes for a URL: the global names, plus those of the most specific host
 * rule that matches, as the highest-priority redirect rule wins (ARCHITECTURE.md, AD-02).
 *
 * @param url - The URL as the browser would request it.
 * @param ruleData - The whole rule data.
 * @returns The exact names removed from that URL.
 */
export function trackingNamesForUrl(url: string, ruleData: TrackingRuleData): readonly string[] {
  const hostname = hostnameOf(url);
  const globalNames = ruleData.globalParameters.map((parameter) => parameter.name);
  const matchingHostRules = ruleData.hostRules.filter((hostRule) =>
    isOnHost(hostname, hostRule.host),
  );
  const mostSpecificHostRule = matchingHostRules.toSorted(
    (left, right) => right.host.split(".").length - left.host.split(".").length,
  )[0];
  if (mostSpecificHostRule === undefined) {
    return globalNames;
  }
  return [...globalNames, ...mostSpecificHostRule.parameters.map((parameter) => parameter.name)];
}

/**
 * Clean a URL with the names the browser would remove on its site.
 *
 * @param url - The URL as the browser would request it.
 * @param ruleData - The whole rule data.
 * @returns The cleaned URL and the names removed from it.
 */
export function cleanForSite(url: string, ruleData: TrackingRuleData): CleanedUrl {
  return cleanUrl(url, trackingNamesForUrl(url, ruleData));
}
