/**
 * The per-tab tally the popup shows: each cleaning the browser did on a tab, recorded only when
 * the browser's redirect equals what the core would have produced, so the popup never claims a
 * removal the address bar does not show (ARCHITECTURE.md, AD-05). It lives in `storage.session`:
 * on the device, gone when the browser closes.
 */
import type { TrackingRuleData } from "../rules/data.ts";
import { cleanForSite } from "./clean-url.ts";
import { defaultSiteSettings, type SiteSettings } from "./settings.ts";

/** One cleaning: the host, the names removed and when, in milliseconds since the epoch. */
export interface TabCleaning {
  readonly host: string;
  readonly removed: readonly string[];
  readonly atMilliseconds: number;
}

/**
 * A tab's cleanings: the newest few, oldest first, for the popup's list, and how many there were
 * in all, for the count, which keeps growing after the list is full.
 */
export interface TabTally {
  readonly cleanings: readonly TabCleaning[];
  readonly cleanedLinkCount: number;
}

/** One redirect the browser reported: the URL requested and where it was sent instead. */
export interface ObservedRedirect {
  readonly url: string;
  readonly redirectUrl: string;
}

/** The most cleanings kept per tab; the popup shows the newest. */
export const maximumCleaningsKept = 20;

/** A tab nothing was cleaned on yet. */
export const emptyTabTally: TabTally = { cleanings: [], cleanedLinkCount: 0 };

/** What every tab's tally key starts with. */
export const tallyStorageKeyPrefix = "tally:";

/** The key one tab's tally lives under in `storage.session`. */
export function tallyStorageKey(tabId: number): string {
  return `${tallyStorageKeyPrefix}${tabId}`;
}

/**
 * Add a redirect to a tab's tally when it is a cleaning the core agrees with.
 *
 * @param tabTally - The tab's tally so far.
 * @param observedRedirect - The redirect the browser reported.
 * @param ruleData - The rule data the browser's rules were built from.
 * @param atMilliseconds - When it happened.
 * @param siteSettings - The settings the rules were built from; none by default.
 * @returns The new tally, or the same object when the redirect is not counted.
 */
export function recordRedirect(
  tabTally: TabTally,
  observedRedirect: ObservedRedirect,
  ruleData: TrackingRuleData,
  atMilliseconds: number,
  siteSettings: SiteSettings = defaultSiteSettings,
): TabTally {
  const coreResult = cleanForSite(observedRedirect.url, ruleData, siteSettings);
  if (coreResult.removed.length === 0 || coreResult.url !== observedRedirect.redirectUrl) {
    return tabTally;
  }
  const host = URL.canParse(observedRedirect.url) ? new URL(observedRedirect.url).hostname : "";
  const newCleaning: TabCleaning = { host, removed: coreResult.removed, atMilliseconds };
  return {
    cleanings: [...tabTally.cleanings, newCleaning].slice(-maximumCleaningsKept),
    cleanedLinkCount: tabTally.cleanedLinkCount + 1,
  };
}

/** A tab's tally with its newest cleanings taken back: the site was let through after all. */
export function withoutNewestCleanings(tabTally: TabTally, cleaningCount: number): TabTally {
  return {
    cleanedLinkCount: Math.max(0, tabTally.cleanedLinkCount - cleaningCount),
    cleanings: tabTally.cleanings.slice(0, Math.max(0, tabTally.cleanings.length - cleaningCount)),
  };
}

/** This many cleanings on one site, this close together, are one address going round in circles. */
const circlingCleaningCount = 8;
const circlingMilliseconds = 10_000;

/**
 * Say whether a site puts its tracker back each time it is removed: the browser then gives up with
 * "redirected you too many times", and the page loads only with the site turned off.
 *
 * @param tabTally - The tab's tally.
 * @param siteHost - The host of the address the tab is on.
 * @returns True when the tab's newest cleanings are that site's, one straight after another.
 */
export function isCircling(tabTally: TabTally, siteHost: string): boolean {
  const newestCleanings = tabTally.cleanings.slice(-circlingCleaningCount);
  const [firstCleaning] = newestCleanings;
  const lastCleaning = newestCleanings.at(-1);
  return (
    newestCleanings.length === circlingCleaningCount &&
    firstCleaning !== undefined &&
    lastCleaning !== undefined &&
    newestCleanings.every((cleaning) => cleaning.host === siteHost) &&
    lastCleaning.atMilliseconds - firstCleaning.atMilliseconds < circlingMilliseconds
  );
}

/** Read a stored tally back, keeping only well-formed cleanings. */
export function parseTabTally(storedValue: unknown): TabTally {
  if (typeof storedValue !== "object" || storedValue === null || !("cleanings" in storedValue)) {
    return emptyTabTally;
  }
  const storedCleanings = Array.isArray(storedValue.cleanings) ? storedValue.cleanings : [];
  const cleanings = storedCleanings.filter(
    (storedCleaning): storedCleaning is TabCleaning =>
      typeof storedCleaning === "object" &&
      storedCleaning !== null &&
      typeof storedCleaning.host === "string" &&
      Array.isArray(storedCleaning.removed) &&
      storedCleaning.removed.every((removedName: unknown) => typeof removedName === "string") &&
      typeof storedCleaning.atMilliseconds === "number",
  );
  const storedCount =
    "cleanedLinkCount" in storedValue && Number.isSafeInteger(storedValue.cleanedLinkCount)
      ? Number(storedValue.cleanedLinkCount)
      : cleanings.length;
  return { cleanings, cleanedLinkCount: Math.max(storedCount, cleanings.length) };
}
