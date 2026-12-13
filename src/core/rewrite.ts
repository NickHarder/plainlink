/**
 * Rewriting a link to where it really goes, in one pass: through a redirect wrapper (unwrap.ts),
 * through an AMP page to the publisher's own (UC-09), and from an Amazon product link to
 * `/dp/<id>` (UC-08); then cleaned. The content script puts the result in a link's place; "Copy
 * clean link" copies it. The address bar is not rewritten by path: only the browser's own
 * parameter rules apply there (ARCHITECTURE.md, AD-11).
 */
import type { TrackingRuleData } from "../rules/data.ts";
import {
  amazonProductPathPattern,
  amazonStorefrontHosts,
  ampCacheHostSuffix,
  googleAmpHosts,
} from "../rules/rewrites.ts";
import { cleanForSite } from "./clean-url.ts";
import { isSiteOff, type SiteSettings } from "./settings.ts";
import { type UnwrapOptions, wrapperTargetOf } from "./unwrap.ts";

/** The scheme of every publisher page an AMP address names. */
const httpsScheme = "https:";

/** An absolute http(s) URL, parsed, or `undefined`. */
function parsedWebUrl(candidateUrl: string): URL | undefined {
  if (!URL.canParse(candidateUrl)) {
    return undefined;
  }
  const parsedUrl = new URL(candidateUrl);
  return parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:" ? parsedUrl : undefined;
}

/** The publisher's page behind an AMP address, or `undefined` when it is not one. */
function publisherPageOf(parsedUrl: URL): string | undefined {
  // Only the `s/` forms, which name an https page: UC-09 never sends a user to plain http.
  const ampPathPattern = googleAmpHosts.has(parsedUrl.hostname)
    ? /^\/amp\/s\/(.+)$/
    : parsedUrl.hostname.endsWith(ampCacheHostSuffix)
      ? /^\/[cv]\/s\/(.+)$/
      : undefined;
  const publisherHostAndPath = ampPathPattern?.exec(parsedUrl.pathname)?.[1];
  if (publisherHostAndPath === undefined) {
    return undefined;
  }
  const publisherPage = parsedWebUrl(
    `${httpsScheme}//${publisherHostAndPath}${parsedUrl.search}${parsedUrl.hash}`,
  );
  // A publisher's host has a dot: `/amp/s/` alone would otherwise read as a host named `s`.
  return publisherPage === undefined || !publisherPage.hostname.includes(".")
    ? undefined
    : publisherPage.href;
}

/** An Amazon product link cut to `/dp/<id>` with its query and fragment, or `undefined`. */
function amazonProductLinkOf(parsedUrl: URL): string | undefined {
  if (!amazonStorefrontHosts.has(parsedUrl.hostname)) {
    return undefined;
  }
  const productId = amazonProductPathPattern.exec(parsedUrl.pathname)?.[1];
  if (productId === undefined) {
    return undefined;
  }
  const shortPath = `/dp/${productId}`;
  return parsedUrl.pathname === shortPath
    ? undefined
    : `${parsedUrl.origin}${shortPath}${parsedUrl.search}${parsedUrl.hash}`;
}

/**
 * One way a link was rewritten before cleaning: a tracking redirect skipped, an AMP copy
 * replaced by the publisher's page, an Amazon product link shortened.
 */
export type RewriteStep = "redirect" | "amp" | "amazon";

/** A rewritten link: where it goes before cleaning, the link to use, and the steps taken. */
export interface RewrittenLink {
  readonly uncleanedUrl: string;
  readonly finalUrl: string;
  readonly rewriteSteps: readonly RewriteStep[];
}

/**
 * Where a link really goes, before and after cleaning, or `undefined` when there is nothing to
 * rewrite. Each stage passes on the raw destination; cleaning happens once, at the end, so the
 * names it removes can be told ("Test a link").
 *
 * @param url - The link's URL, as `HTMLAnchorElement.href` gives it.
 * @param ruleData - The rule data.
 * @param siteSettings - The user's settings: kept names stay, and with `honourSitesOff` a
 *   destination on a site turned off is reached but not cleaned or shortened.
 * @param unwrapOptions - Whether sites turned off are honoured (the page) or not (the copy).
 * @returns The rewritten link, or `undefined` to leave it as it is.
 */
export function rewriteLinkDetailed(
  url: string,
  ruleData: TrackingRuleData,
  siteSettings: SiteSettings,
  unwrapOptions: UnwrapOptions,
): RewrittenLink | undefined {
  const isLeftAlone = (hostname: string): boolean =>
    unwrapOptions.honourSitesOff && isSiteOff(siteSettings, hostname);
  const afterWrapper = wrapperTargetOf(url) ?? url;
  const wrapperOrSource = parsedWebUrl(afterWrapper);
  if (wrapperOrSource === undefined) {
    return undefined;
  }
  const afterAmp = publisherPageOf(wrapperOrSource) ?? afterWrapper;
  const stepsBeforeAmazon: readonly RewriteStep[] = [
    ...(afterWrapper === url ? [] : ["redirect" as const]),
    ...(afterAmp === afterWrapper ? [] : ["amp" as const]),
  ];
  const ampOrSource = parsedWebUrl(afterAmp);
  if (ampOrSource === undefined || isLeftAlone(ampOrSource.hostname)) {
    return afterAmp === url
      ? undefined
      : { uncleanedUrl: afterAmp, finalUrl: afterAmp, rewriteSteps: stepsBeforeAmazon };
  }
  const afterAmazon = amazonProductLinkOf(ampOrSource) ?? afterAmp;
  if (afterAmazon === url) {
    return undefined;
  }
  return {
    uncleanedUrl: afterAmazon,
    finalUrl: cleanForSite(afterAmazon, ruleData, siteSettings).url,
    rewriteSteps: [...stepsBeforeAmazon, ...(afterAmazon === afterAmp ? [] : ["amazon" as const])],
  };
}

/**
 * Where a link really goes, cleaned, or `undefined` when there is nothing to rewrite.
 *
 * @param url - The link's URL, as `HTMLAnchorElement.href` gives it.
 * @param ruleData - The rule data.
 * @param siteSettings - The user's settings (see `rewriteLinkDetailed`).
 * @param unwrapOptions - Whether sites turned off are honoured (the page) or not (the copy).
 * @returns The rewritten link, or `undefined` to leave it as it is.
 */
export function rewriteLink(
  url: string,
  ruleData: TrackingRuleData,
  siteSettings: SiteSettings,
  unwrapOptions: UnwrapOptions,
): string | undefined {
  return rewriteLinkDetailed(url, ruleData, siteSettings, unwrapOptions)?.finalUrl;
}
