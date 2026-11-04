/**
 * Unwrapping redirect wrappers: decode the destination a wrapper carries, refuse anything that is
 * not an absolute `http:` or `https:` URL, and clean what is left. A refusal leaves the link as
 * the page wrote it, so a page can never turn a wrapper into script (docs/audit/security.md,
 * SEC-01).
 */
import type { TrackingRuleData } from "../rules/data.ts";
import { type RedirectWrapper, redirectWrappers, type TargetEncoding } from "../rules/wrappers.ts";
import { cleanForSite } from "./clean-url.ts";
import { defaultSiteSettings, isSiteOff, type SiteSettings } from "./settings.ts";

/** How an unwrap treats the user's sites turned off. */
export interface UnwrapOptions {
  /**
   * True for the content script: a destination on a site turned off is reached without its
   * wrapper but left uncleaned, as the browser's allow rule leaves it. False for "Copy clean
   * link", an explicit action that ignores the off switch (ARCHITECTURE.md, AD-06).
   */
  readonly honourSitesOff: boolean;
}

/** The only schemes a target may have. */
const allowedTargetProtocols: ReadonlySet<string> = new Set(["http:", "https:"]);

/** The wrapper a parsed URL is, if any: an exact host or a label-anchored suffix, and its path. */
function wrapperFor(parsedUrl: URL): RedirectWrapper | undefined {
  return redirectWrappers.find(
    (redirectWrapper) =>
      (redirectWrapper.hosts.includes(parsedUrl.hostname) ||
        redirectWrapper.hostSuffixes.some((hostSuffix) =>
          parsedUrl.hostname.endsWith(hostSuffix),
        )) &&
      redirectWrapper.pathPattern.test(parsedUrl.pathname),
  );
}

/** Bing's mark before the base64 target. */
const bingTargetMark = "a1";

/**
 * Decode a target as its wrapper wrote it, or `undefined` when it is not decodable. Bing writes
 * `a1` and the URL in URL-safe base64; anything else that is not exactly that is refused.
 */
function decodedTargetOf(rawTarget: string, targetEncoding: TargetEncoding): string | undefined {
  switch (targetEncoding) {
    case "url-encoded":
      return rawTarget;
    case "bing-base64": {
      const base64Part = rawTarget.startsWith(bingTargetMark)
        ? rawTarget.slice(bingTargetMark.length)
        : "";
      const unpaddedBase64 = base64Part.replace(/=+$/, "");
      // A base64 length of 4n+1, or padding on a length that is not a multiple of 4, is not
      // base64 at all: `atob` would throw, and one malformed link must never stop the rest of a
      // page being cleaned (the review of 2026-11-04).
      if (
        !/^[A-Za-z0-9_-]+={0,2}$/.test(base64Part) ||
        unpaddedBase64.length % 4 === 1 ||
        (base64Part.length !== unpaddedBase64.length && base64Part.length % 4 !== 0)
      ) {
        return undefined;
      }
      const standardBase64 = unpaddedBase64.replaceAll("-", "+").replaceAll("_", "/");
      const decodedBytes = Uint8Array.from(atob(standardBase64), (character) =>
        character.charCodeAt(0),
      );
      return new TextDecoder("utf-8", { fatal: false }).decode(decodedBytes);
    }
    default: {
      const unhandledEncoding: never = targetEncoding;
      return unhandledEncoding;
    }
  }
}

/**
 * The destination a wrapped URL carries, decoded but not cleaned, or `undefined` when the URL is
 * not a known wrapper or its target is not an absolute `http:` or `https:` URL.
 *
 * @param url - A link's URL, as `HTMLAnchorElement.href` gives it.
 * @returns The target, as an absolute http(s) URL, or `undefined`.
 */
export function wrapperTargetOf(url: string): string | undefined {
  if (!URL.canParse(url)) {
    return undefined;
  }
  const parsedUrl = new URL(url);
  const redirectWrapper = wrapperFor(parsedUrl);
  if (redirectWrapper === undefined) {
    return undefined;
  }
  const rawTarget = redirectWrapper.targetParameterNames
    .map((targetParameterName) => parsedUrl.searchParams.get(targetParameterName))
    .find((targetValue) => targetValue !== null && targetValue !== "");
  const decodedTarget =
    rawTarget === undefined || rawTarget === null
      ? undefined
      : decodedTargetOf(rawTarget, redirectWrapper.targetEncoding);
  if (decodedTarget === undefined || !URL.canParse(decodedTarget)) {
    return undefined;
  }
  const parsedTarget = new URL(decodedTarget);
  return allowedTargetProtocols.has(parsedTarget.protocol) ? parsedTarget.href : undefined;
}

/**
 * The cleaned destination of a wrapped URL, or `undefined` when the URL is not a known wrapper or
 * its target is unsafe or not an absolute URL.
 *
 * @param url - A link's URL, as `HTMLAnchorElement.href` gives it.
 * @param ruleData - The rule data, to clean the target with.
 * @param siteSettings - The user's settings, whose kept names stay; none by default.
 * @param unwrapOptions - Whether a destination on a site turned off is left uncleaned.
 * @returns The URL to put in the link's place, or `undefined` to leave the link alone.
 */
export function unwrapRedirect(
  url: string,
  ruleData: TrackingRuleData,
  siteSettings: SiteSettings = defaultSiteSettings,
  unwrapOptions: UnwrapOptions = { honourSitesOff: false },
): string | undefined {
  const targetUrl = wrapperTargetOf(url);
  if (targetUrl === undefined) {
    return undefined;
  }
  if (unwrapOptions.honourSitesOff && isSiteOff(siteSettings, new URL(targetUrl).hostname)) {
    return targetUrl;
  }
  return cleanForSite(targetUrl, ruleData, siteSettings).url;
}
