/**
 * Whose tracking a removed name is, for the popup: "fbclid" says nothing to most people, "Facebook"
 * does. Only names whose owner is known are here; the sources are beside each name in
 * src/rules/data.ts.
 */

/** Owners by the names they start, or are. */
const ownerPatterns: readonly (readonly [pattern: RegExp, owner: string])[] = [
  [/^(fbclid$|fb_|mibextid$|__tn__$)/, "Facebook"],
  [/^(igshid|igsh)$/, "Instagram"],
  [/^(gclid|dclid|gbraid|wbraid|gclsrc|srsltid|_gl)$|^gad_/, "Google"],
  [/^msclkid$/, "Microsoft Ads"],
  [/^mc_(cid|eid|tc)$/, "Mailchimp"],
  [/^(_hsenc|_hsmi|__hstc|__hssc|__hsfp|hsCtaTracking)$|^hsa_/, "HubSpot"],
  [/^(yclid|ysclid)$/, "Yandex"],
  [/^ttclid$/, "TikTok"],
  [/^twclid$/, "X"],
  [/^epik$/, "Pinterest"],
  [/^li_fat_id$/, "LinkedIn"],
  [/^mkt_tok$/, "Marketo"],
  [/^oly_/, "Omeda"],
  [/^vero_/, "Vero"],
  [/^ml_subscriber/, "MailerLite"],
  [/^_kx$/, "Klaviyo"],
  [/^_bhlid$/, "beehiiv"],
  [/^bsft_/, "Blueshift"],
  [/^rdt_cid$/, "Reddit"],
  [/^ScCid$/, "Snapchat"],
  [/^(s_kwcid|ef_id)$/, "Adobe"],
  [/^(mtm|pk)_/, "Matomo"],
  [/^guce_/, "Yahoo"],
];

/** The campaign tags any tool can read: whose they are is not known from the name. */
const campaignTagPattern = /^utm_/;

/** Whose a name is: a company, or a campaign tag anyone may read. */
export type TrackerOwner =
  | { readonly kind: "company"; readonly name: string }
  | { readonly kind: "campaign-tag" };

/**
 * Say whose tracking a parameter name is.
 *
 * @param parameterName - A removed name, as the link had it.
 * @returns The owner, or `undefined` when it is not known: a site's own, or the user's.
 */
export function trackerOwnerOf(parameterName: string): TrackerOwner | undefined {
  if (campaignTagPattern.test(parameterName)) {
    return { kind: "campaign-tag" };
  }
  const ownerEntry = ownerPatterns.find(([pattern]) => pattern.test(parameterName));
  return ownerEntry === undefined ? undefined : { kind: "company", name: ownerEntry[1] };
}
