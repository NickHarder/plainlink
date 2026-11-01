/**
 * Unwrapping redirect wrappers: decode the destination a wrapper carries, refuse anything that is
 * not an absolute `http:` or `https:` URL, and clean what is left. A refusal leaves the link as
 * the page wrote it, so a page can never turn a wrapper into script (docs/audit/security.md,
 * SEC-01).
 */
import type { TrackingRuleData } from "../rules/data.ts";
import { type RedirectWrapper, redirectWrappers } from "../rules/wrappers.ts";
import { cleanForSite } from "./clean-url.ts";
import { defaultSiteSettings, type SiteSettings } from "./settings.ts";

/** The only schemes a target may have. */
const allowedTargetProtocols: ReadonlySet<string> = new Set(["http:", "https:"]);

/** The wrapper a parsed URL is, if any: exact host and exact path. */
function wrapperFor(parsedUrl: URL): RedirectWrapper | undefined {
  return redirectWrappers.find(
    (redirectWrapper) =>
      redirectWrapper.hosts.includes(parsedUrl.hostname) &&
      redirectWrapper.pathname === parsedUrl.pathname,
  );
}

/**
 * The cleaned destination of a wrapped URL, or `undefined` when the URL is not a known wrapper or
 * its target is unsafe or not an absolute URL.
 *
 * @param url - A link's URL, as `HTMLAnchorElement.href` gives it.
 * @param ruleData - The rule data, to clean the target with.
 * @param siteSettings - The user's settings, whose kept names stay; none by default.
 * @returns The URL to put in the link's place, or `undefined` to leave the link alone.
 */
export function unwrapRedirect(
  url: string,
  ruleData: TrackingRuleData,
  siteSettings: SiteSettings = defaultSiteSettings,
): string | undefined {
  if (!URL.canParse(url)) {
    return undefined;
  }
  const parsedUrl = new URL(url);
  const redirectWrapper = wrapperFor(parsedUrl);
  if (redirectWrapper === undefined) {
    return undefined;
  }
  const decodedTarget = redirectWrapper.targetParameterNames
    .map((targetParameterName) => parsedUrl.searchParams.get(targetParameterName))
    .find((targetValue) => targetValue !== null && targetValue !== "");
  if (decodedTarget === undefined || decodedTarget === null || !URL.canParse(decodedTarget)) {
    return undefined;
  }
  const parsedTarget = new URL(decodedTarget);
  if (!allowedTargetProtocols.has(parsedTarget.protocol)) {
    return undefined;
  }
  return cleanForSite(parsedTarget.href, ruleData, siteSettings).url;
}
