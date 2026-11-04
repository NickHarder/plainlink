/**
 * The rule data: the tracking parameter names Link Cleaner removes, on every site and on named
 * hosts. The browser's rule engine, the popup and the copied link all read this one list, so they
 * cannot drift. Names are matched exactly and case-sensitively, as the browser matches them: never
 * a wildcard (ARCHITECTURE.md, DV-04). Every entry names its source and has a corpus case
 * (tests/corpus/), and no name that carries function anywhere is on the global list.
 */

/** One parameter name and where it is documented or named as tracking. */
export interface TrackingParameter {
  readonly name: string;
  readonly source: string;
}

/** The names removed on one host and its subdomains, on top of the global ones. */
export interface HostTrackingRule {
  readonly host: string;
  readonly parameters: readonly TrackingParameter[];
}

/** All of the rule data. */
export interface TrackingRuleData {
  readonly globalParameters: readonly TrackingParameter[];
  readonly hostRules: readonly HostTrackingRule[];
}

/** Google Analytics documents these as the campaign parameters of its URL builder. */
const googleAnalyticsUtmSource =
  "Google Analytics, URL builder campaign parameters (support.google.com/analytics/answer/10917952)";

/** The owner's brief names these as tracking parameters to remove (BRIEF.md). */
const briefSource = "BRIEF.md and docs/PLAN.md Phase 2, the owner's list";

/** Names removed on every site. */
const globalParameters: readonly TrackingParameter[] = [
  { name: "utm_source", source: googleAnalyticsUtmSource },
  { name: "utm_medium", source: googleAnalyticsUtmSource },
  { name: "utm_campaign", source: googleAnalyticsUtmSource },
  { name: "utm_term", source: googleAnalyticsUtmSource },
  { name: "utm_content", source: googleAnalyticsUtmSource },
  { name: "utm_id", source: googleAnalyticsUtmSource },
  { name: "utm_source_platform", source: googleAnalyticsUtmSource },
  { name: "utm_creative_format", source: googleAnalyticsUtmSource },
  { name: "utm_marketing_tactic", source: googleAnalyticsUtmSource },
  { name: "fbclid", source: `${briefSource}: Meta's click identifier` },
  { name: "gclid", source: `${briefSource}: Google Ads click identifier` },
  { name: "dclid", source: `${briefSource}: Google display click identifier` },
  { name: "gbraid", source: `${briefSource}: Google Ads app-to-web click identifier` },
  { name: "wbraid", source: `${briefSource}: Google Ads web-to-app click identifier` },
  { name: "msclkid", source: `${briefSource}: Microsoft Advertising click identifier` },
  { name: "mc_cid", source: `${briefSource}: Mailchimp campaign identifier` },
  { name: "mc_eid", source: `${briefSource}: Mailchimp subscriber identifier` },
  { name: "igshid", source: `${briefSource}: Instagram share identifier` },
  { name: "_hsenc", source: `${briefSource}: HubSpot email tracking` },
  { name: "_hsmi", source: `${briefSource}: HubSpot email tracking` },
  { name: "yclid", source: `${briefSource}: Yandex click identifier` },
  { name: "ttclid", source: "TikTok Ads: the click id its auto-tagging appends" },
  { name: "twclid", source: "X (Twitter) Ads: the click id its conversion tracking appends" },
  { name: "epik", source: "Pinterest Ads: the click id its enhanced match appends" },
  { name: "li_fat_id", source: "LinkedIn Insight Tag: the first-party ad click id" },
  { name: "mkt_tok", source: "Adobe Marketo Engage: the email click tracking token" },
  { name: "__hstc", source: "HubSpot: the visitor cookie passed between domains in a link" },
  { name: "__hssc", source: "HubSpot: the session cookie passed between domains in a link" },
  { name: "__hsfp", source: "HubSpot: the browser fingerprint passed between domains in a link" },
  { name: "_gl", source: "Google tag linker: cookies passed between domains in a link" },
  { name: "srsltid", source: "Google Merchant Center auto-tagging of organic shopping clicks" },
  { name: "oly_enc_id", source: "Omeda: the encoded subscriber id in email links" },
  { name: "oly_anon_id", source: "Omeda: the anonymous visitor id in email links" },
  { name: "vero_id", source: "Vero: the subscriber id in email links" },
  { name: "vero_conv", source: "Vero: the conversion id in email links" },
];

/** `si` is a share identifier on these hosts; elsewhere it may carry function, so it is per host. */
const shareIdentifier: TrackingParameter = {
  name: "si",
  source: `${briefSource}: YouTube and Spotify share identifier`,
};

/** Names removed on one host and its subdomains only. */
const hostRules: readonly HostTrackingRule[] = [
  { host: "youtube.com", parameters: [shareIdentifier] },
  { host: "youtu.be", parameters: [shareIdentifier] },
  { host: "spotify.com", parameters: [shareIdentifier] },
  {
    host: "linkedin.com",
    parameters: [
      { name: "trk", source: "LinkedIn: its internal referral tag on links to its pages" },
    ],
  },
  {
    host: "amazon.com",
    parameters: [{ name: "ref_", source: `${briefSource}: Amazon's internal referrer tag` }],
  },
];

/** The whole rule data, as the background and `cleanForSite` read it. */
export const trackingRuleData: TrackingRuleData = { globalParameters, hostRules };

/** The global names alone, for the tracer bullet's tests and the global rule. */
export const globalTrackingParameterNames: readonly string[] = globalParameters.map(
  (parameter) => parameter.name,
);
