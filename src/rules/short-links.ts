/**
 * Hosts whose short links hide where they go: only their server knows, and Plainlink never asks it
 * for the user. "Test a link" says so, instead of "Nothing removed" alone. The browser cleans the
 * destination as the link is opened, like any other address.
 */
export const shortLinkHosts: ReadonlySet<string> = new Set([
  "a.co",
  "amzn.eu",
  "amzn.to",
  "bit.ly",
  "buff.ly",
  "cutt.ly",
  "dlvr.it",
  "fb.me",
  "goo.gl",
  "is.gd",
  "lnkd.in",
  "ow.ly",
  "rb.gy",
  "shorturl.at",
  "t.co",
  "t.ly",
  "tinyurl.com",
  "trib.al",
  "v.gd",
]);
