/**
 * The public link scanners: sites where people paste a link to see whether it is safe, and whose
 * scans other people can then look through. Each was found holding private links in one of two
 * studies of 2026: LeakyLinks (Mustafa et al., IEEE S&P 2026) or The Silent Spill (Ramadan et al.,
 * arXiv 2602.21826).
 */
export const linkScannerHosts: readonly string[] = [
  "urlscan.io",
  "virustotal.com",
  "hybrid-analysis.com",
  "any.run",
  "joesandbox.com",
  "urlquery.net",
  "radar.cloudflare.com",
];
