/**
 * The redirect wrappers Link Cleaner skips: hosts that send a click through themselves with the
 * real destination URL-encoded in a parameter. The browser's rule engine cannot decode that
 * parameter, so the content script does (ARCHITECTURE.md, CAP-03). Hosts are matched exactly:
 * only these hosts, on this path, are wrappers. Shorteners whose destination is known only to
 * their server (t.co, bit.ly) are not here: unwrapping them means fetching them.
 */

/** One wrapper: its exact hosts, its path, and the parameters that may carry the target. */
export interface RedirectWrapper {
  readonly hosts: readonly string[];
  readonly pathname: string;
  readonly targetParameterNames: readonly string[];
  readonly source: string;
}

/** Every wrapper the content script skips. */
export const redirectWrappers: readonly RedirectWrapper[] = [
  {
    hosts: ["google.com", "www.google.com"],
    pathname: "/url",
    targetParameterNames: ["q", "url"],
    source: "BRIEF.md: google.com/url?q=",
  },
  {
    hosts: ["l.facebook.com", "lm.facebook.com"],
    pathname: "/l.php",
    targetParameterNames: ["u"],
    source: "BRIEF.md: l.facebook.com/l.php?u=",
  },
  {
    hosts: ["youtube.com", "www.youtube.com", "m.youtube.com"],
    pathname: "/redirect",
    targetParameterNames: ["q"],
    source: "BRIEF.md: youtube.com/redirect?q=",
  },
  {
    hosts: ["l.instagram.com"],
    pathname: "/",
    targetParameterNames: ["u"],
    source: "Meta's outbound link shim, the same as l.facebook.com, on Instagram",
  },
];
