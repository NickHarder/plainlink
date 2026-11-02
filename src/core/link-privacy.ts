/**
 * Link privacy beyond the URL: the referrer policy a link should carry so that another site learns
 * at most the page's origin (`https://site.example/`), never its full address. Chrome's default
 * already does this, but a page can ask for more (`unsafe-url`), in a `<meta name="referrer">`, a
 * header or the link's own attribute; the content script caps each link it touches
 * (ARCHITECTURE.md, AD-10).
 */

/** The policy the content script sets: full address on the same site, origin only elsewhere. */
export const cappedReferrerPolicy = "strict-origin-when-cross-origin";

/** Policies that already send no more than the origin to another site, which are left alone. */
const policiesAtLeastAsStrict: ReadonlySet<string> = new Set([
  "no-referrer",
  "same-origin",
  "origin",
  "strict-origin",
  cappedReferrerPolicy,
]);

/**
 * The referrer policy to put on a link, or `undefined` to leave the one it has.
 *
 * @param currentPolicy - The link's `referrerPolicy` as the DOM reports it: empty when the link
 *   sets none, so the page's own policy applies; an unknown value, which the browser ignores.
 * @returns The capped policy when the current one could send more than the origin elsewhere.
 */
export function trimmedReferrerPolicy(currentPolicy: string): string | undefined {
  return policiesAtLeastAsStrict.has(currentPolicy) ? undefined : cappedReferrerPolicy;
}
