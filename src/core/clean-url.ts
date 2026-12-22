/**
 * `cleanUrl`, the pure core. It removes tracking parameters from a URL exactly as Chrome's
 * declarativeNetRequest `removeParams` does, byte for byte, so what the popup lists and what
 * "Copy clean link" copies match what the address bar shows (ARCHITECTURE.md, AD-03).
 */

import type { TrackingRuleData } from "../rules/data.ts";
import { defaultSiteSettings, type SiteSettings } from "./settings.ts";
import { removedNamesForHostname } from "./site-rules.ts";

/**
 * How the browser rewrites the query it keeps once it removed something: Chrome writes a bare
 * name as `name=`, Firefox leaves it bare (seen in CI's Firefox run, 2026-11-02).
 */
export interface QueryStyle {
  readonly rewritesBareNames: boolean;
}

/**
 * The browser this bundle was built for: the build defines `LINK_CLEANER_BROWSER` (esbuild
 * `define`); outside a build, as in the unit tests, it is Chrome.
 */
declare const LINK_CLEANER_BROWSER: string | undefined;

/** The query style of the browser this code runs in. */
export const browserQueryStyle: QueryStyle = {
  rewritesBareNames:
    typeof LINK_CLEANER_BROWSER === "undefined" || LINK_CLEANER_BROWSER !== "firefox",
};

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

/** A bare name is written `name=` once anything was removed, as Chrome rewrites it. */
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
 * @param queryStyle - How the browser rewrites what it keeps; this build's browser by default.
 * @returns The cleaned URL and the names removed from it.
 */
export function cleanUrl(
  url: string,
  trackingParameterNames: readonly string[],
  queryStyle: QueryStyle = browserQueryStyle,
): CleanedUrl {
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
    .map((keptPart) => (queryStyle.rewritesBareNames ? withExplicitValue(keptPart) : keptPart));
  const keptQuery = keptParts.length === 0 ? "" : `?${keptParts.join("&")}`;
  return { url: `${beforeQuery}${keptQuery}${fragment}`, removed: removedNames };
}

/** The hostname of a URL, lower-cased as the browser compares it; empty when it does not parse. */
function hostnameOf(url: string): string {
  return URL.canParse(url) ? new URL(url).hostname : "";
}

/** Each rule data's patterns of addresses left whole, compiled once. */
const leftWholePatternsByData = new WeakMap<TrackingRuleData, readonly RegExp[]>();

/** Whether a URL is one nothing is removed from, as the browser's allow rules decide it. */
function isLeftWhole(url: string, ruleData: TrackingRuleData): boolean {
  const knownPatterns = leftWholePatternsByData.get(ruleData);
  const leftWholePatterns =
    knownPatterns ??
    (ruleData.addressesLeftWhole ?? []).map(({ pattern }) => new RegExp(pattern, "i"));
  if (knownPatterns === undefined) {
    leftWholePatternsByData.set(ruleData, leftWholePatterns);
  }
  return leftWholePatterns.some((leftWholePattern) => leftWholePattern.test(url));
}

/**
 * The names the browser removes for a URL, given the rule data and the user's settings.
 *
 * @param url - The URL as the browser would request it.
 * @param ruleData - The whole rule data.
 * @param siteSettings - The user's settings; none by default.
 * @returns The exact names removed from that URL.
 */
export function trackingNamesForUrl(
  url: string,
  ruleData: TrackingRuleData,
  siteSettings: SiteSettings = defaultSiteSettings,
): readonly string[] {
  return isLeftWhole(url, ruleData)
    ? []
    : removedNamesForHostname(hostnameOf(url), ruleData, siteSettings);
}

/**
 * Clean a URL with the names the browser would remove on its site.
 *
 * @param url - The URL as the browser would request it.
 * @param ruleData - The whole rule data.
 * @param siteSettings - The user's settings, whose kept names stay; none by default.
 * @returns The cleaned URL and the names removed from it.
 */
export function cleanForSite(
  url: string,
  ruleData: TrackingRuleData,
  siteSettings: SiteSettings = defaultSiteSettings,
): CleanedUrl {
  return cleanUrl(url, trackingNamesForUrl(url, ruleData, siteSettings));
}
