/**
 * Which hosts' links the content script has to read at all. A page can hold thousands of links, and
 * nearly all go to hosts Plainlink neither unwraps, shortens nor marks: those are passed over after
 * one look at the hostname, without parsing the address.
 */
import { affiliatePrograms } from "../rules/affiliate-programs.ts";
import { amazonStorefrontHosts, ampCacheHostSuffix } from "../rules/rewrites.ts";
import { googleHostPattern, redirectWrappers } from "../rules/wrappers.ts";

/** Every listed host, and every listed suffix without its leading dot. */
const hostsToRead: ReadonlySet<string> = new Set([
  ...redirectWrappers.flatMap((redirectWrapper) => [
    ...redirectWrapper.hosts,
    ...redirectWrapper.hostSuffixes.map((hostSuffix) => hostSuffix.slice(1)),
  ]),
  ...amazonStorefrontHosts,
  ampCacheHostSuffix.slice(1),
  ...affiliatePrograms.flatMap((affiliateProgram) => [
    ...affiliateProgram.clickHosts,
    ...affiliateProgram.storeHosts,
  ]),
]);

/**
 * Whether links to a host may be wrapped, shortened or paid.
 *
 * @param hostname - A link's hostname, lower case as the browser gives it.
 * @returns True when the host, or a domain it belongs to, is on one of the lists.
 */
export function isHostToRead(hostname: string): boolean {
  let remainingHost = hostname;
  while (remainingHost !== "") {
    if (hostsToRead.has(remainingHost)) {
      return true;
    }
    const nextDotIndex = remainingHost.indexOf(".");
    remainingHost = nextDotIndex === -1 ? "" : remainingHost.slice(nextDotIndex + 1);
  }
  return googleHostPattern.test(hostname);
}
