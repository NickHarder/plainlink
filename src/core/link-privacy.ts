/**
 * Link privacy beyond the URL: another site should learn at most the page's origin
 * (`https://site.example/`) as referrer, never its full address. Chrome's default already does
 * this, but a page can ask for more, in a `Referrer-Policy` header, a `<meta name="referrer">` or a
 * link's own attribute. Plainlink replaces only the policies that leak (ARCHITECTURE.md, AD-10):
 * a page or a link with a stricter policy, or none, is never touched, since writing a policy on it
 * would loosen the page's own.
 */

/** The policy put in a leaky one's place: full address on the same site, origin only elsewhere. */
export const cappedReferrerPolicy = "strict-origin-when-cross-origin";

/** The policies that send a page's full address to other sites. */
export const leakyReferrerPolicies: ReadonlySet<string> = new Set([
  "unsafe-url",
  "no-referrer-when-downgrade",
]);

/** The old name a `<meta name="referrer">` may still use for `unsafe-url`. */
const legacyUnsafeUrlMetaValue = "always";

/**
 * The referrer policy to put in place of a link's or a page's, or `undefined` to leave it.
 *
 * @param currentPolicy - The policy as written: a link's `referrerPolicy` or a meta's `content`.
 * @returns The capped policy when the current one sends the full address elsewhere.
 */
export function trimmedReferrerPolicy(currentPolicy: string): string | undefined {
  return leakyReferrerPolicies.has(currentPolicy.trim().toLowerCase())
    ? cappedReferrerPolicy
    : undefined;
}

/** The same for a page's `<meta name="referrer">`, which may use an old name. */
export function trimmedMetaReferrerPolicy(metaContent: string): string | undefined {
  return metaContent.trim().toLowerCase() === legacyUnsafeUrlMetaValue
    ? cappedReferrerPolicy
    : trimmedReferrerPolicy(metaContent);
}
