/**
 * The rule data: the tracking parameter names Plainlink removes, on every site and on named
 * hosts. The browser's rule engine, the popup and the copied link all read this one list, so they
 * cannot drift. Names are matched exactly and case-sensitively, as the browser matches them: never
 * a wildcard (ARCHITECTURE.md, DV-04). Every entry names its source and has a corpus case
 * (tests/corpus/), and no name that carries function anywhere is on the global list.
 */

import { amazonStorefrontDomains, ebayStorefrontDomains } from "./storefronts.ts";

/** One parameter name and where it is documented or named as tracking. */
export interface TrackingParameter {
  readonly name: string;
  readonly source: string;
}

/** What differs on one host and its subdomains from the global names. */
export interface HostTrackingRule {
  readonly host: string;
  /** Names removed there, on top of the global ones. */
  readonly parameters: readonly TrackingParameter[];
  /** Global names the site needs to work, which stay there; the source says what breaks. */
  readonly keptParameters?: readonly TrackingParameter[];
}

/** All of the rule data. */
export interface TrackingRuleData {
  readonly globalParameters: readonly TrackingParameter[];
  readonly hostRules: readonly HostTrackingRule[];
  /** Addresses nothing is removed from. */
  readonly addressesLeftWhole?: readonly AddressLeftWhole[];
}

/** One kind of address nothing is removed from: a pattern, and what would break. */
export interface AddressLeftWhole {
  readonly pattern: string;
  readonly source: string;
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
  { name: "utm_name", source: "Reddit and older Google Analytics links: the campaign's name" },
  { name: "utm_social", source: "Social schedulers: which network a link was shared on" },
  { name: "utm_social-type", source: "Social schedulers: which kind of post carried a link" },
  { name: "utm_brand", source: "Conde Nast's social links: which title shared it" },
  { name: "utm_cid", source: "Campaign links: the subscriber or campaign id" },
  { name: "utm_reader", source: "Feed readers: which reader opened the link" },
  { name: "utm_referrer", source: "Yandex Metrica: the page the visitor came from" },
  { name: "utm_viz_id", source: "Visualization embeds: which chart a link came from" },
  { name: "utm_pubreferrer", source: "Publisher networks: the page the visitor came from" },
  { name: "utm_swu", source: "Sendwithus: the email a link was in" },
  { name: "gclsrc", source: "Google Ads: which product made the gclid beside it" },
  { name: "gad_source", source: "Google Ads: where the ad was shown, added beside the click id" },
  { name: "gad_campaignid", source: "Google Ads: the campaign id, added beside the click id" },
  { name: "ysclid", source: "Yandex Search: the click id on organic results" },
  { name: "_openstat", source: "Openstat: the campaign label of Russian ad networks" },
  { name: "fb_action_ids", source: "Meta: the Open Graph story a link was opened from" },
  { name: "fb_action_types", source: "Meta: the kind of story a link was opened from" },
  { name: "fb_source", source: "Meta: where on Facebook a link was opened" },
  { name: "fb_ref", source: "Meta: the social plugin's referral label" },
  ...[
    "hsa_acc",
    "hsa_cam",
    "hsa_grp",
    "hsa_ad",
    "hsa_src",
    "hsa_tgt",
    "hsa_kw",
    "hsa_mt",
    "hsa_net",
    "hsa_ver",
  ].map((name) => ({ name, source: "HubSpot Ads: the auto-tracking template of an ad's link" })),
  { name: "hsCtaTracking", source: "HubSpot: the call-to-action button that was clicked" },
  { name: "mc_tc", source: "Mailchimp: the tracking code of a campaign link" },
  { name: "ml_subscriber", source: "MailerLite: the subscriber's id in email links" },
  { name: "ml_subscriber_hash", source: "MailerLite: the subscriber's hash in email links" },
  { name: "_kx", source: "Klaviyo: the id that ties an email click to a person" },
  { name: "_bhlid", source: "beehiiv: the link id of a newsletter click" },
  { name: "bsft_clkid", source: "Blueshift: the click id in email links" },
  { name: "bsft_eid", source: "Blueshift: the campaign id in email links" },
  { name: "bsft_mid", source: "Blueshift: the message id in email links" },
  { name: "bsft_uid", source: "Blueshift: the user id in email links" },
  { name: "wickedid", source: "Wicked Reports: the ad click id" },
  { name: "rb_clickid", source: "RedTrack: the ad click id" },
  { name: "rdt_cid", source: "Reddit Ads: the click id its auto-tagging appends" },
  { name: "ScCid", source: "Snapchat Ads: the click id its auto-tagging appends" },
  { name: "s_kwcid", source: "Adobe Advertising: the keyword an ad click came from" },
  { name: "ef_id", source: "Adobe Advertising: the visitor id of an ad click" },
  ...["campaign", "source", "medium", "keyword", "content", "cid", "group", "placement"].map(
    (field) => ({ name: `mtm_${field}`, source: "Matomo: the campaign tags of its URL builder" }),
  ),
  ...["campaign", "source", "medium", "keyword", "kwd", "content", "cid"].map((field) => ({
    name: `pk_${field}`,
    source: "Matomo, under its old name Piwik: the campaign tags",
  })),
  {
    name: "guce_referrer",
    source: "Yahoo: the page a visitor came from, carried past its consent",
  },
  { name: "guce_referrer_sig", source: "Yahoo: the signature of guce_referrer" },
];

/** Make entries for several names with one source. */
function parametersFrom(source: string, names: readonly string[]): readonly TrackingParameter[] {
  return names.map((name) => ({ name, source }));
}

/** `si` is a share identifier on these hosts; elsewhere it may carry function, so it is per host. */
const shareIdentifier: TrackingParameter = {
  name: "si",
  source: `${briefSource}: YouTube and Spotify share identifier`,
};

/** YouTube's: the share identifier and the click's place in a list. */
const youTubeParameters: readonly TrackingParameter[] = [
  shareIdentifier,
  { name: "pp", source: "YouTube: the search or recommendation a video was opened from" },
];

/** Amazon's, on every storefront. The affiliate's own (`tag`, `linkCode`, `ascsubtag`) stay. */
const amazonParameters: readonly TrackingParameter[] = [
  { name: "ref_", source: `${briefSource}: Amazon's internal referrer tag` },
  ...parametersFrom("Amazon: which recommendation widget a product was opened from", [
    "pd_rd_i",
    "pd_rd_r",
    "pd_rd_w",
    "pd_rd_wg",
    "pf_rd_i",
    "pf_rd_m",
    "pf_rd_p",
    "pf_rd_r",
    "pf_rd_s",
    "pf_rd_t",
    "content-id",
  ]),
  ...parametersFrom("Amazon: the search a product was opened from, and when", [
    "qid",
    "sr",
    "sprefix",
    "crid",
    "dib",
    "dib_tag",
  ]),
  { name: "social_share", source: "Amazon: the id of its Share button" },
];

/** X's, on both of its domains. */
const xParameters = parametersFrom("X: who shared a post and from which app, and embeds' origin", [
  "s",
  "t",
  "ref_src",
  "ref_url",
]);

/** Alibaba's stores share one click-tracing scheme. */
const alibabaParameters = parametersFrom("Alibaba: where on its pages a link was clicked", [
  "spm",
  "scm",
]);

/** eBay's click tracing. The affiliate's own (`campid`, `mkcid`, `mkrid`) stay. */
const ebayParameters = parametersFrom("eBay: where on its pages a listing was clicked", [
  "_trkparms",
  "_trksid",
]);

/** Why a site keeps a global name: known from other cleaners' public exception lists. */
const reportedBrokenSource =
  "Reported broken without it by users of other URL cleaners (ClearURLs' and AdGuard's exceptions)";

/** The campaign names a few sites read to work out what to show. */
const campaignNamesThatWork = parametersFrom(reportedBrokenSource, [
  "utm_source",
  "utm_medium",
  "utm_campaign",
]);

/** What differs on one host and its subdomains. */
const hostRules: readonly HostTrackingRule[] = [
  { host: "youtube.com", parameters: youTubeParameters },
  { host: "youtu.be", parameters: youTubeParameters },
  { host: "spotify.com", parameters: [shareIdentifier] },
  {
    host: "linkedin.com",
    parameters: [
      { name: "trk", source: "LinkedIn: its internal referral tag on links to its pages" },
      ...parametersFrom("LinkedIn: the page, person or click a link was opened from", [
        "lipi",
        "rcm",
        "trackingId",
      ]),
    ],
  },
  ...amazonStorefrontDomains.map((host) => ({ host, parameters: amazonParameters })),
  ...ebayStorefrontDomains.map((host) => ({ host, parameters: ebayParameters })),
  {
    host: "instagram.com",
    parameters: [{ name: "igsh", source: "Instagram: who shared a post, in place of igshid" }],
  },
  { host: "x.com", parameters: xParameters },
  { host: "twitter.com", parameters: xParameters },
  {
    host: "facebook.com",
    parameters: parametersFrom("Facebook: the app, person and feed story a link came from", [
      "mibextid",
      "__tn__",
    ]),
  },
  {
    host: "reddit.com",
    parameters: parametersFrom("Reddit: who shared a post, and the email or app it came from", [
      "share_id",
      "correlation_id",
      "ref_campaign",
      "ref_source",
    ]),
  },
  {
    host: "tiktok.com",
    parameters: parametersFrom("TikTok: the share and the device a video was opened from", [
      "_r",
      "_t",
      "is_from_webapp",
      "sender_device",
    ]),
  },
  {
    host: "aliexpress.com",
    parameters: [
      ...alibabaParameters,
      ...parametersFrom("AliExpress: the search or test a product was shown in", [
        "pvid",
        "algo_pvid",
        "algo_expid",
        "algo_exp_id",
        "btsid",
        "ws_ab_test",
      ]),
    ],
  },
  { host: "alibaba.com", parameters: alibabaParameters },
  { host: "taobao.com", parameters: alibabaParameters },
  { host: "tmall.com", parameters: alibabaParameters },
  // Sites that read a global name to work: reported broken by users of other URL cleaners.
  {
    host: "transfernow.net",
    parameters: [],
    keptParameters: campaignNamesThatWork,
  },
  {
    host: "sendgb.com",
    parameters: [],
    keptParameters: campaignNamesThatWork,
  },
  {
    host: "canadacompanyregistry.com",
    parameters: [],
    keptParameters: campaignNamesThatWork,
  },
  {
    host: "onet.pl",
    parameters: [],
    keptParameters: campaignNamesThatWork,
  },
  {
    host: "app.plex.tv",
    parameters: [],
    keptParameters: campaignNamesThatWork,
  },
  {
    host: "greenbuildingadvisor.com",
    parameters: [],
    keptParameters: parametersFrom(reportedBrokenSource, ["oly_enc_id"]),
  },
];

/**
 * Addresses left whole, whatever they carry: on these pages a "tracking" name says who is asking,
 * and without it the page cannot do its job. Written for the browser's rule engine (RE2) and
 * JavaScript alike, and matched without regard to case.
 */
const addressesLeftWhole: readonly AddressLeftWhole[] = [
  {
    pattern: "^https?://[^?#]*/unsubscribe[^/?#]*\\?[^#]*mkt_tok=",
    source: "Marketo: the unsubscribe page finds the subscriber by mkt_tok",
  },
  {
    pattern: "^https?://[^#]*[?&]mkt_unsubscribe=",
    source: "Marketo: the same page under a name of the sender's own",
  },
  {
    pattern: "^https?://[^?#]*/email/emailwebview\\?",
    source: "Marketo: 'View as web page' finds the email by mkt_tok",
  },
  {
    pattern: "^https?://(www\\.)?(x|twitter)\\.com/i/redirect\\?",
    source: "X: links in its emails are signed, and `t` is part of the signature",
  },
];

/** The whole rule data, as the background and `cleanForSite` read it. */
export const trackingRuleData: TrackingRuleData = {
  globalParameters,
  hostRules,
  addressesLeftWhole,
};

/** The global names alone, for the tracer bullet's tests and the global rule. */
export const globalTrackingParameterNames: readonly string[] = globalParameters.map(
  (parameter) => parameter.name,
);
