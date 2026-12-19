/**
 * The affiliate programs Paid Link recognizes: links that earn whoever wrote the page a commission
 * when a reader buys through them. Plainlink marks these links and never changes them, so the
 * writer is still paid (docs/PLAN.md, Phase 18). A program is recognized by its click host, or by a
 * store's host together with the parameter that carries the affiliate's id. Hosts match exactly or
 * as a parent domain at a label boundary (`go.skimresources.com` matches `skimresources.com`;
 * `notamazon.com` never matches `amazon.com`).
 */

/** One affiliate program and how its links are told apart. */
export interface AffiliateProgram {
  /** The program's name, as the popup and the mark's hover text show it. */
  readonly name: string;
  /** Hosts whose every link is the program's click tracker. */
  readonly clickHosts: readonly string[];
  /** Store hosts whose links are the program's only when one of `idParameterNames` is present. */
  readonly storeHosts: readonly string[];
  /** The parameters that carry the affiliate's id on a store host. */
  readonly idParameterNames: readonly string[];
  /** Where the hosts and parameters are documented. */
  readonly source: string;
}

/** Amazon's storefronts, as Associates links name them. */
const amazonStoreHosts: readonly string[] = [
  "amazon.com",
  "amazon.co.uk",
  "amazon.de",
  "amazon.fr",
  "amazon.it",
  "amazon.es",
  "amazon.ca",
  "amazon.co.jp",
  "amazon.in",
  "amazon.com.au",
  "amazon.com.mx",
  "amazon.com.br",
  "amazon.nl",
  "amazon.se",
  "amazon.pl",
];

/** eBay's storefronts, as eBay Partner Network links name them. */
const ebayStoreHosts: readonly string[] = [
  "ebay.com",
  "ebay.co.uk",
  "ebay.de",
  "ebay.fr",
  "ebay.it",
  "ebay.es",
  "ebay.ca",
  "ebay.com.au",
];

/** Every program Paid Link marks. */
export const affiliatePrograms: readonly AffiliateProgram[] = [
  {
    name: "Amazon Associates",
    clickHosts: ["amzn.to"],
    storeHosts: amazonStoreHosts,
    idParameterNames: ["tag"],
    source:
      "Amazon Associates help: the store id travels in `tag`; SiteStripe's short links are amzn.to",
  },
  {
    name: "eBay Partner Network",
    clickHosts: ["rover.ebay.com"],
    storeHosts: ebayStoreHosts,
    idParameterNames: ["campid"],
    source: "eBay Partner Network: the campaign id travels in `campid`; older links use rover",
  },
  {
    name: "Apple Services Performance Partners",
    clickHosts: [],
    storeHosts: [
      "apps.apple.com",
      "music.apple.com",
      "books.apple.com",
      "podcasts.apple.com",
      "tv.apple.com",
    ],
    idParameterNames: ["at"],
    source: "Apple Services Performance Partners: the affiliate token travels in `at`",
  },
  {
    name: "Skimlinks",
    clickHosts: ["go.skimresources.com", "go.redirectingat.com"],
    storeHosts: [],
    idParameterNames: [],
    source: "Skimlinks: its click redirect hosts",
  },
  {
    name: "Sovrn Commerce",
    clickHosts: ["redirect.viglink.com", "sovrn.co"],
    storeHosts: [],
    idParameterNames: [],
    source: "Sovrn Commerce, formerly VigLink: its click redirect hosts",
  },
  {
    name: "Impact",
    clickHosts: [
      "sjv.io",
      "pxf.io",
      "7eer.net",
      "evyy.net",
      "ojrq.net",
      "7tiv.net",
      "goto.walmart.com",
      "goto.target.com",
    ],
    storeHosts: [],
    idParameterNames: [],
    source: "Impact: its tracking-link domains, and the vanity hosts Walmart and Target run on it",
  },
  {
    name: "CJ",
    clickHosts: [
      "anrdoezrs.net",
      "dpbolvw.net",
      "jdoqocy.com",
      "kqzyfj.com",
      "tkqlhce.com",
      "qksrv.net",
      "ftjcfx.com",
      "lduhtrp.net",
      "awltovhc.com",
      "tqlkg.com",
      "emjcd.com",
    ],
    storeHosts: [],
    idParameterNames: [],
    source: "CJ (Commission Junction): its click domains",
  },
  {
    name: "Rakuten Advertising",
    clickHosts: ["click.linksynergy.com"],
    storeHosts: [],
    idParameterNames: [],
    source: "Rakuten Advertising, formerly LinkShare: its click host",
  },
  {
    name: "ShareASale",
    clickHosts: ["shareasale.com", "shareasale-analytics.com"],
    storeHosts: [],
    idParameterNames: [],
    source: "ShareASale: its click hosts (`shareasale.com/r.cfm`)",
  },
  {
    name: "Awin",
    clickHosts: ["awin1.com"],
    storeHosts: [],
    idParameterNames: [],
    source: "Awin: its click host (`awin1.com/cread.php`)",
  },
  {
    name: "Partnerize",
    clickHosts: ["prf.hn"],
    storeHosts: [],
    idParameterNames: [],
    source: "Partnerize: its click host",
  },
  {
    name: "Pepperjam",
    clickHosts: ["pntra.com", "pntrs.com", "pntrac.com", "pjtra.com", "pjatr.com", "gopjn.com"],
    storeHosts: [],
    idParameterNames: [],
    source: "Pepperjam (Ascend): its click domains",
  },
  {
    name: "FlexOffers",
    clickHosts: ["track.flexlinkspro.com", "track.flexlinks.com"],
    storeHosts: [],
    idParameterNames: [],
    source: "FlexOffers: its click hosts",
  },
  {
    name: "Geniuslink",
    clickHosts: ["geni.us"],
    storeHosts: [],
    idParameterNames: [],
    source: "Geniuslink: its short-link host, which adds the writer's affiliate tags",
  },
  {
    name: "LTK",
    clickHosts: ["rstyle.me", "liketk.it"],
    storeHosts: [],
    idParameterNames: [],
    source: "LTK, formerly rewardStyle: its creator link hosts",
  },
  {
    name: "Howl",
    clickHosts: ["howl.me", "howl.link"],
    storeHosts: [],
    idParameterNames: [],
    source: "Howl, formerly Narrativ: its creator link hosts",
  },
];

/**
 * The name shown for a link the page itself marks `rel="sponsored"`, which Google asks sites to
 * put on paid and affiliate links (developers.google.com/search/docs/crawling-indexing/qualify-outbound-links).
 */
export const sponsoredByPageProgramName = "Marked sponsored by this site";
