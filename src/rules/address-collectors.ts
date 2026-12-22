/**
 * The trackers whose requests carry the full address of the page they run on, and of the page
 * before it, in their own address. Each names the hosts it reports to, the paths that report, and
 * the parameters that hold a page's address. Nothing else on those hosts is touched: a map, a
 * sign-in or a payment that also passes an address must keep it. Chrome refuses a pattern that takes
 * too much memory, and with it every other rule, so one tracker's paths may take several entries;
 * the browser tests fail when one is refused.
 *
 * LinkedIn's and X's are left out on purpose: their scripts send the same address a second time in a
 * request's body, which no rule can change, so trimming the first would hide nothing. Google's requests
 * for the advertisements themselves are left out too: they choose what to show by the address.
 */

/** One tracker's reporting address. */
export interface AddressCollector {
  /** The product, as the popup names it: a company may have others that are not trimmed. */
  readonly product: string;
  /** The hosts it reports to; subdomains are included. */
  readonly hosts: readonly string[];
  /** The start of the paths that report, after the first slash, as an RE2 pattern. */
  readonly pathPattern: string;
  /** The parameters that hold a page's address. */
  readonly addressParameterNames: readonly string[];
  /** How the hosts, paths and parameters are known. */
  readonly source: string;
}

/** Every tracker whose reports Plainlink trims. */
export const addressCollectors: readonly AddressCollector[] = [
  {
    product: "Google Analytics",
    hosts: ["google-analytics.com", "analytics.google.com", "stats.g.doubleclick.net"],
    pathPattern: "(?:[a-z]/)*collect",
    addressParameterNames: ["dl", "dr"],
    source: "Google Analytics: seen in the requests of Google's own gtag.js, 2026-12-22",
  },
  {
    product: "Google Ads",
    hosts: ["google.com", "googleadservices.com", "doubleclick.net"],
    pathPattern: "(?:pagead|rmkt)/",
    addressParameterNames: ["url", "ref"],
    source: "Google Ads: seen in the requests of Google's own gtag.js, 2026-12-22",
  },
  {
    product: "Google Ads",
    hosts: ["google.com", "doubleclick.net", "googlesyndication.com"],
    pathPattern: "ccm/collect",
    addressParameterNames: ["dl", "dr"],
    source: "Google Ads: seen in the requests of gtag.js, and on two stores' pages, 2026-12-22",
  },
  {
    product: "Meta Pixel",
    hosts: ["facebook.com"],
    pathPattern: "tr\\b",
    addressParameterNames: ["dl", "rl"],
    source: "Meta Pixel: seen in the requests of Meta's own fbevents.js, 2026-12-22",
  },
  {
    product: "Microsoft Advertising",
    hosts: ["bat.bing.com", "bat.bing.net"],
    pathPattern: "action/",
    addressParameterNames: ["p", "r"],
    source: "Microsoft Advertising: seen in the requests of Microsoft's own bat.js, 2026-12-22",
  },
  {
    product: "Yandex Metrica",
    hosts: ["mc.yandex.ru", "mc.yandex.com"],
    pathPattern: "(?:watch|clmap|webvisor)/",
    addressParameterNames: ["page-url", "page-ref"],
    source: "Yandex Metrica: seen in the requests and the code of its own tag.js, 2026-12-22",
  },
];
