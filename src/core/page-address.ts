/**
 * The page's address in what trackers send. A referrer policy does not reach it: the tracker's
 * script reads the address itself and puts it in its own request. A rule in the browser cuts it
 * down to the site there, `https://shop.example/orders?id=7` to `https://shop.example`, so the
 * request still goes out and nothing on the page waits for an answer that never comes
 * (ARCHITECTURE.md, AD-16). An address sent in a request's body is out of a rule's reach.
 */
import { type AddressCollector, addressCollectors } from "../rules/address-collectors.ts";
import { isHostOrSubdomainOf } from "./link-hosts.ts";

/** The kinds of request trackers report with; a page or a frame opened is never one. */
export const reportResourceTypes = ["image", "script", "xmlhttprequest", "ping", "other"] as const;

/** What every tab's list of companies starts with in `storage.session`. */
export const trimmedForStorageKeyPrefix = "trimmed-for:";

/** The key a tab's list of companies lives under in `storage.session`. */
export function trimmedForStorageKey(tabId: number): string {
  return `${trimmedForStorageKeyPrefix}${tabId}`;
}

/**
 * The RE2 pattern of a report that still holds more than a site in one of its address parameters.
 * The first group ends with the site, the second starts after the address. One address is cut at
 * each redirect; cut to the site, it no longer matches, so the redirects end.
 *
 * @param collector - The tracker.
 * @returns The pattern, for a rule's `regexFilter`.
 */
export function untrimmedReportPattern(collector: AddressCollector): string {
  const names = collector.addressParameterNames.join("|");
  const site = "https?(?:%3A|:)(?:%2F|/)(?:%2F|/)[^%&/?#:]+";
  // The address's own question mark may be written plainly, so the query starts at the first one.
  return `^(https?://[^/?]+/${collector.pathPattern}.*[?&](?:${names})=${site})[%/?#:][^&]*(.*)$`;
}

/**
 * The company a trimmed report went to, or `undefined` when the redirect is not such a trim.
 *
 * @param url - The report's address before the redirect.
 * @param redirectUrl - The address after it.
 */
export function companyOfTrimmedReport(url: string, redirectUrl: string): string | undefined {
  if (!URL.canParse(url)) {
    return undefined;
  }
  const { hostname } = new URL(url);
  return addressCollectors.find(
    (collector) =>
      isHostOrSubdomainOf(hostname, collector.hosts) &&
      url.replace(new RegExp(untrimmedReportPattern(collector), "i"), "$1$2") === redirectUrl &&
      url !== redirectUrl,
  )?.company;
}

/** A stored list of companies read back, or an empty one. */
export function parseTrimmedFor(storedValue: unknown): readonly string[] {
  return Array.isArray(storedValue)
    ? storedValue.filter((company): company is string => typeof company === "string")
    : [];
}
