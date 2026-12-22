/**
 * Paid Link: which affiliate program, if any, pays the writer of a page when a reader buys through
 * a link. A pure function of the link's address (and, for `rel="sponsored"`, the page's own label),
 * so vitest covers it without a browser. It checks the link as written, then the destination
 * behind a redirect Plainlink already unwraps (src/core/unwrap.ts). It only reads: Plainlink never
 * removes a commission (docs/PLAN.md, Phase 18).
 */
import { type AffiliateProgram, affiliatePrograms } from "../rules/affiliate-programs.ts";
import { wrapperTargetOf } from "./unwrap.ts";

/** An absolute http(s) URL, parsed, or `undefined`. */
function parsedWebUrl(candidateUrl: string): URL | undefined {
  if (!URL.canParse(candidateUrl)) {
    return undefined;
  }
  const parsedUrl = new URL(candidateUrl);
  return parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:" ? parsedUrl : undefined;
}

/**
 * Whether a hostname is a listed host or a subdomain of it, at a label boundary.
 *
 * @param hostname - The link's hostname, lower case as `URL` gives it.
 * @param listedHosts - The program's hosts.
 */
export function isHostOrSubdomainOf(hostname: string, listedHosts: readonly string[]): boolean {
  return listedHosts.some(
    (listedHost) => hostname === listedHost || hostname.endsWith(`.${listedHost}`),
  );
}

/** The program a parsed link belongs to, or `undefined`. */
function programOfParsedUrl(parsedUrl: URL): AffiliateProgram | undefined {
  return affiliatePrograms.find(
    (affiliateProgram) =>
      isHostOrSubdomainOf(parsedUrl.hostname, affiliateProgram.clickHosts) ||
      (isHostOrSubdomainOf(parsedUrl.hostname, affiliateProgram.storeHosts) &&
        affiliateProgram.idParameterNames.some(
          (idParameterName) => (parsedUrl.searchParams.get(idParameterName) ?? "") !== "",
        )),
  );
}

/**
 * The name of the affiliate program behind a link, or `undefined` when it earns nobody a
 * commission that Plainlink can see.
 *
 * @param url - The link's address, as `HTMLAnchorElement.href` gives it.
 * @returns The program's name, such as "Amazon Associates".
 */
export function affiliateProgramOf(url: string): string | undefined {
  const asWritten = parsedWebUrl(url);
  if (asWritten === undefined) {
    return undefined;
  }
  const programAsWritten = programOfParsedUrl(asWritten);
  if (programAsWritten !== undefined) {
    return programAsWritten.name;
  }
  const unwrappedTarget = wrapperTargetOf(url, false);
  const unwrapped = unwrappedTarget === undefined ? undefined : parsedWebUrl(unwrappedTarget);
  return unwrapped === undefined ? undefined : programOfParsedUrl(unwrapped)?.name;
}

/** What the content script knows about one link when it decides whether it is paid. */
export interface LinkFacts {
  /** The link's address, as `HTMLAnchorElement.href` gives it, before Plainlink rewrites it. */
  readonly url: string;
  /** The link's `rel` tokens, lower case. */
  readonly relTokens: readonly string[];
  /** The hostname of the page the link is on. */
  readonly pageHostname: string;
}

/**
 * The program a link on a page pays through, or `undefined`. A link to the page's own site is
 * never paid: a store's links to its own pages are not a writer's recommendation. A link the page
 * marks `rel="sponsored"` is paid even when its program is not on the list.
 *
 * @param linkFacts - The link's address, its `rel` and the page's hostname.
 * @param sponsoredLabel - The name to give a link that only `rel="sponsored"` marks.
 * @returns The program's name, or `undefined`.
 */
export function paidProgramOfLink(
  linkFacts: LinkFacts,
  sponsoredLabel: string,
): string | undefined {
  const destination = parsedWebUrl(linkFacts.url);
  if (destination === undefined) {
    return undefined;
  }
  const pageHostname = linkFacts.pageHostname.replace(/^www\./, "");
  const destinationHostname = destination.hostname.replace(/^www\./, "");
  if (pageHostname !== "" && destinationHostname === pageHostname) {
    return undefined;
  }
  const programName = affiliateProgramOf(linkFacts.url);
  if (programName !== undefined) {
    return programName;
  }
  return linkFacts.relTokens.includes("sponsored") ? sponsoredLabel : undefined;
}

/** How many paid links a page holds, per program, in the order first seen. */
export type PaidLinkCounts = Readonly<Record<string, number>>;

/**
 * Add one paid link to the counts.
 *
 * @param paidLinkCounts - The counts so far.
 * @param programName - The program of the link just found.
 * @returns New counts with that program's count one higher.
 */
export function withPaidLinkCounted(
  paidLinkCounts: PaidLinkCounts,
  programName: string,
): PaidLinkCounts {
  return { ...paidLinkCounts, [programName]: (paidLinkCounts[programName] ?? 0) + 1 };
}

/** The popup's view of a page's paid links: the total, and each program with its count. */
export interface PaidLinkSummary {
  readonly totalCount: number;
  readonly programs: readonly { readonly name: string; readonly count: number }[];
}

/**
 * Sum the counts and order the programs, most links first, then by name.
 *
 * @param paidLinkCounts - The counts the page's content script reported.
 * @returns The total and the ordered programs.
 */
export function summarizePaidLinks(paidLinkCounts: PaidLinkCounts): PaidLinkSummary {
  const programs = Object.entries(paidLinkCounts)
    .filter(([, count]) => Number.isSafeInteger(count) && count > 0)
    .map(([name, count]) => ({ name, count }))
    .sort((first, second) => second.count - first.count || first.name.localeCompare(second.name));
  const totalCount = programs.reduce((runningTotal, program) => runningTotal + program.count, 0);
  return { totalCount, programs };
}
