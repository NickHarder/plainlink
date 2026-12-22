/**
 * Sites that will not load without their tracker. A few put it back each time it is removed, by a
 * redirect or a script, and the page then never loads: Chrome gives up on a server's redirects, and
 * a script's go on for ever. Plainlink sees the same address cleaned again and again in one tab, and
 * lets that site through there: in that tab, for that site, until the tab is closed. Nothing is
 * kept for other tabs or later visits, so a site gains nothing by insisting on a tracker it was
 * not sent (ARCHITECTURE.md, AD-14).
 */

/** An address a tab keeps coming back to: how many times it was cleaned, and since when. */
export interface RepeatedCleaning {
  readonly address: string;
  readonly count: number;
  readonly sinceMilliseconds: number;
}

/** This many cleanings of one address in one tab, this close together, are not a person's doing. */
const insistingCount = 4;
const insistingMilliseconds = 10_000;

/** The first id of the session rules that let a site through; the dynamic rules have their own ids. */
const firstLetThroughRuleId = 1;

/** The most sites let through at a time; past it the oldest is cleaned again. */
export const maximumLetThroughRules = 50;

/** Above every rule that cleans, as for a site turned off. */
const letThroughRulePriority = 1_000;

/**
 * Note one more cleaning in a tab.
 *
 * @param earlierCleaning - What was noted for the tab, if anything.
 * @param cleanUrl - The address the cleaning left.
 * @param atMilliseconds - When, in milliseconds since the epoch.
 * @returns The note to keep: one more for the same page, or a new one.
 */
export function withCleaningNoted(
  earlierCleaning: RepeatedCleaning | undefined,
  cleanUrl: string,
  atMilliseconds: number,
): RepeatedCleaning {
  const { origin, pathname } = new URL(cleanUrl);
  const address = `${origin}${pathname}`;
  return earlierCleaning?.address === address &&
    atMilliseconds - earlierCleaning.sinceMilliseconds < insistingMilliseconds
    ? { ...earlierCleaning, count: earlierCleaning.count + 1 }
    : { address, count: 1, sinceMilliseconds: atMilliseconds };
}

/** Whether a tab's page keeps putting its tracker back. */
export function isInsisting(repeatedCleaning: RepeatedCleaning): boolean {
  return repeatedCleaning.count >= insistingCount;
}

/** Whether a site is let through in a tab, by the session rules in force. */
export function isLetThrough(
  sessionRules: readonly chrome.declarativeNetRequest.Rule[],
  tabId: number,
  hostname: string,
): boolean {
  return sessionRules.some(
    ({ condition }) =>
      condition.tabIds?.includes(tabId) === true &&
      condition.requestDomains?.includes(hostname) === true,
  );
}

/**
 * The change to the session rules that lets a site through in one tab.
 *
 * @param sessionRules - The rules in force.
 * @param tabId - The tab.
 * @param hostname - The site's host, as in the address.
 * @returns What to hand `updateSessionRules`.
 */
export function letThroughUpdate(
  sessionRules: readonly chrome.declarativeNetRequest.Rule[],
  tabId: number,
  hostname: string,
): chrome.declarativeNetRequest.UpdateRuleOptions {
  const ruleIds = sessionRules.map((sessionRule) => sessionRule.id).sort((a, b) => a - b);
  return {
    removeRuleIds: ruleIds.slice(0, Math.max(0, ruleIds.length + 1 - maximumLetThroughRules)),
    addRules: [
      {
        id: (ruleIds.at(-1) ?? firstLetThroughRuleId - 1) + 1,
        priority: letThroughRulePriority,
        action: { type: "allow" },
        condition: { resourceTypes: ["main_frame"], requestDomains: [hostname], tabIds: [tabId] },
      },
    ],
  };
}

/** The ids of the rules made for a tab, to take away once it is closed. */
export function ruleIdsOfTab(
  sessionRules: readonly chrome.declarativeNetRequest.Rule[],
  tabId: number,
): number[] {
  return sessionRules
    .filter(({ condition }) => condition.tabIds?.includes(tabId) === true)
    .map((sessionRule) => sessionRule.id);
}
