/**
 * What the popup shows, worked out from the tab, the extension's access to it, its tally and the
 * site's switch, as plain data, so it is tested without a browser. The popup only renders it.
 */
import { isOnSite } from "./settings.ts";
import type { TabTally } from "./tally.ts";

/**
 * A removed name, how many of the tab's cleanings removed it, and whether keeping it on this site
 * would change anything: only when it was removed on this site, not in a frame from another.
 */
export interface RemovedNameCount {
  readonly name: string;
  readonly count: number;
  readonly isKeepableHere: boolean;
}

/** The four things the popup can be showing. */
export type PopupViewKind = "cleaning" | "site-off" | "no-site-access" | "not-a-web-page";

/** Everything the popup renders. */
export interface PopupView {
  readonly kind: PopupViewKind;
  readonly siteHost: string;
  readonly cleanedLinkCount: number;
  readonly removedNames: readonly RemovedNameCount[];
  readonly keptNames: readonly string[];
  /** The sites turned off that make this one off: this host, or a site it belongs to. */
  readonly sitesMakingThisOff: readonly string[];
}

/** What the popup knows when it opens. */
export interface PopupFacts {
  readonly tabUrl: string;
  readonly hasHostAccess: boolean;
  readonly tally: TabTally;
  readonly isSiteOff: boolean;
  readonly keptNames?: readonly string[];
  readonly sitesMakingThisOff?: readonly string[];
}

/** Each removed name with its count, most removed first, ties in first-seen order. */
function countRemovedNames(tally: TabTally, siteHost: string): RemovedNameCount[] {
  const countsByName = new Map<string, number>();
  const namesRemovedOnThisSite = new Set<string>();
  for (const cleaning of tally.cleanings) {
    const isOnThisSite = siteHost !== "" && isOnSite(cleaning.host, siteHost);
    for (const removedName of cleaning.removed) {
      countsByName.set(removedName, (countsByName.get(removedName) ?? 0) + 1);
      if (isOnThisSite) {
        namesRemovedOnThisSite.add(removedName);
      }
    }
  }
  return [...countsByName.entries()]
    .map(([name, count]) => ({ name, count, isKeepableHere: namesRemovedOnThisSite.has(name) }))
    .toSorted((left, right) => right.count - left.count);
}

/**
 * Build the popup's view.
 *
 * @param popupFacts - The tab, the access, the tally and the switch.
 * @returns What to render.
 */
export function buildPopupView(popupFacts: PopupFacts): PopupView {
  const parsedTabUrl = URL.canParse(popupFacts.tabUrl) ? new URL(popupFacts.tabUrl) : undefined;
  const isWebPage = parsedTabUrl?.protocol === "http:" || parsedTabUrl?.protocol === "https:";
  const siteHost = isWebPage && parsedTabUrl !== undefined ? parsedTabUrl.hostname : "";
  const cleanedLinkCount = popupFacts.tally.cleanedLinkCount;
  const removedNames = countRemovedNames(popupFacts.tally, siteHost);
  const kindOfView = (): PopupViewKind => {
    if (!isWebPage) {
      return "not-a-web-page";
    }
    if (!popupFacts.hasHostAccess) {
      return "no-site-access";
    }
    return popupFacts.isSiteOff ? "site-off" : "cleaning";
  };
  const keptNames = popupFacts.keptNames ?? [];
  const sitesMakingThisOff = popupFacts.sitesMakingThisOff ?? [];
  return {
    kind: kindOfView(),
    siteHost,
    cleanedLinkCount,
    removedNames,
    keptNames,
    sitesMakingThisOff,
  };
}
