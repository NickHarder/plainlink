/**
 * The redirect wrappers Link Cleaner skips: hosts that send a click through themselves with the
 * real destination encoded in a parameter. The browser's rule engine cannot decode that
 * parameter, so the content script does (ARCHITECTURE.md, CAP-03). Hosts are matched exactly, or
 * by a suffix that starts at a label (`.safelinks.protection.outlook.com`), and paths by a pattern
 * anchored at the start. Shorteners whose destination is known only to their server (t.co,
 * bit.ly) are not here: unwrapping them means fetching them.
 */

/** How a wrapper writes its target into the parameter. */
export type TargetEncoding = "url-encoded" | "bing-base64";

/** One wrapper: where it lives, the parameters that may carry the target, and how it is written. */
export interface RedirectWrapper {
  readonly hosts: readonly string[];
  readonly hostSuffixes: readonly string[];
  readonly pathPattern: RegExp;
  readonly targetParameterNames: readonly string[];
  readonly targetEncoding: TargetEncoding;
  readonly source: string;
}

/** Every wrapper the content script and "Copy clean link" skip. */
export const redirectWrappers: readonly RedirectWrapper[] = [
  {
    hosts: ["google.com", "www.google.com"],
    hostSuffixes: [],
    pathPattern: /^\/url$/,
    targetParameterNames: ["q", "url"],
    targetEncoding: "url-encoded",
    source: "BRIEF.md: google.com/url?q=",
  },
  {
    hosts: ["l.facebook.com", "lm.facebook.com"],
    hostSuffixes: [],
    pathPattern: /^\/l\.php$/,
    targetParameterNames: ["u"],
    targetEncoding: "url-encoded",
    source: "BRIEF.md: l.facebook.com/l.php?u=",
  },
  {
    hosts: ["youtube.com", "www.youtube.com", "m.youtube.com"],
    hostSuffixes: [],
    pathPattern: /^\/redirect$/,
    targetParameterNames: ["q"],
    targetEncoding: "url-encoded",
    source: "BRIEF.md: youtube.com/redirect?q=",
  },
  {
    hosts: ["l.instagram.com"],
    hostSuffixes: [],
    pathPattern: /^\/$/,
    targetParameterNames: ["u"],
    targetEncoding: "url-encoded",
    source: "Meta's outbound link shim, the same as l.facebook.com, on Instagram",
  },
  {
    hosts: [],
    hostSuffixes: [".safelinks.protection.outlook.com"],
    pathPattern: /^\/$/,
    targetParameterNames: ["url"],
    targetEncoding: "url-encoded",
    source: "Microsoft Defender for Office 365 Safe Links, which rewrites links in Outlook mail",
  },
  {
    hosts: ["slack-redir.net"],
    hostSuffixes: [],
    pathPattern: /^\/link$/,
    targetParameterNames: ["url"],
    targetEncoding: "url-encoded",
    source: "Slack's outbound link redirector",
  },
  {
    hosts: ["out.reddit.com"],
    hostSuffixes: [],
    pathPattern: /^\/[\w-]+$/,
    targetParameterNames: ["url"],
    targetEncoding: "url-encoded",
    source: "Reddit's outbound click tracker",
  },
  {
    hosts: ["steamcommunity.com"],
    hostSuffixes: [],
    pathPattern: /^\/linkfilter\/?$/,
    targetParameterNames: ["url", "u"],
    targetEncoding: "url-encoded",
    source: "Steam's link filter page",
  },
  {
    hosts: ["duckduckgo.com", "html.duckduckgo.com"],
    hostSuffixes: [],
    pathPattern: /^\/l\/?$/,
    targetParameterNames: ["uddg"],
    targetEncoding: "url-encoded",
    source: "DuckDuckGo's result redirect",
  },
  {
    hosts: ["bing.com", "www.bing.com"],
    hostSuffixes: [],
    pathPattern: /^\/ck\/a$/,
    targetParameterNames: ["u"],
    targetEncoding: "bing-base64",
    source: "Bing's result click tracker: `u` is `a1` and the target in URL-safe base64",
  },
];
