/**
 * The storefront domains of the two stores Plainlink knows by name, in one place: the parameter
 * rules (data.ts), the product links it shortens (rewrites.ts) and the affiliate programs it marks
 * (affiliate-programs.ts) all read these.
 */

/** Amazon's storefronts. */
export const amazonStorefrontDomains: readonly string[] = [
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
  "amazon.com.be",
  "amazon.ie",
];

/** eBay's storefronts. */
export const ebayStorefrontDomains: readonly string[] = [
  "ebay.com",
  "ebay.co.uk",
  "ebay.de",
  "ebay.fr",
  "ebay.it",
  "ebay.es",
  "ebay.ca",
  "ebay.com.au",
];
