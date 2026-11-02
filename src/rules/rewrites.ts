/**
 * The rule data for links rewritten by their path rather than their parameters: Amazon's product
 * pages, which carry tracking in the path (`/Name/dp/<id>/ref=...`), and Google's AMP pages, which
 * hold the publisher's address in theirs (ARCHITECTURE.md, AD-11).
 */

/** Amazon's storefronts whose product links are cut to `/dp/<id>`: each with and without `www.`. */
export const amazonStorefrontHosts: ReadonlySet<string> = new Set(
  [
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
  ].flatMap((storefront) => [storefront, `www.${storefront}`]),
);

/** A product path: an optional name, `dp/` or `gp/product/`, and a ten-character product id. */
export const amazonProductPathPattern = /^\/(?:[^/]+\/)?(?:dp|gp\/product)\/([A-Z0-9]{10})(?:\/|$)/;

/** Google's AMP viewer: `/amp/s/<host/path>` for an https page, `/amp/<host/path>` for http. */
export const googleAmpHosts: ReadonlySet<string> = new Set(["google.com", "www.google.com"]);

/** The AMP cache's hosts end with this; `/c/s/` and `/v/s/` hold an https page, `/c/` and `/v/` http. */
export const ampCacheHostSuffix = ".cdn.ampproject.org";
