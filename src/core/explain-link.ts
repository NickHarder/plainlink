/**
 * "Test a link": what Plainlink would make of a link the user pastes, and which names it would
 * remove, the same way "Copy clean link" does (the off switch ignored, names kept on a site kept).
 */
import type { TrackingRuleData } from "../rules/data.ts";
import { shortLinkHosts } from "../rules/short-links.ts";
import { cleanForSite } from "./clean-url.ts";
import { rewriteLinkDetailed } from "./rewrite.ts";
import type { SiteSettings } from "./settings.ts";

/** What the settings page shows for a pasted link. */
export interface LinkExplanation {
  readonly isLink: boolean;
  readonly cleanUrl: string;
  readonly removedNames: readonly string[];
  readonly isRewritten: boolean;
  /** The clean link is a short one, which hides where it goes. */
  readonly isShortLink: boolean;
}

/**
 * Explain a pasted link.
 *
 * @param pastedText - What the user pasted, spaces around it allowed.
 * @param ruleData - The rule data.
 * @param siteSettings - The user's settings.
 * @returns The clean link and the names removed, or `isLink: false` for anything but an absolute
 *   http(s) URL.
 */
export function explainLink(
  pastedText: string,
  ruleData: TrackingRuleData,
  siteSettings: SiteSettings,
): LinkExplanation {
  const trimmedText = pastedText.trim();
  const parsedUrl = URL.canParse(trimmedText) ? new URL(trimmedText) : undefined;
  if (
    parsedUrl === undefined ||
    (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:")
  ) {
    return {
      isLink: false,
      cleanUrl: "",
      removedNames: [],
      isRewritten: false,
      isShortLink: false,
    };
  }
  const rewrittenLink = rewriteLinkDetailed(parsedUrl.href, ruleData, siteSettings, {
    honourSitesOff: false,
  });
  const cleanedOriginal = cleanForSite(
    rewrittenLink?.uncleanedUrl ?? parsedUrl.href,
    ruleData,
    siteSettings,
  );
  const cleanUrl = rewrittenLink?.finalUrl ?? cleanedOriginal.url;
  const { hostname, pathname } = new URL(cleanUrl);
  return {
    isLink: true,
    cleanUrl,
    removedNames: cleanedOriginal.removed,
    isRewritten: rewrittenLink !== undefined,
    isShortLink: shortLinkHosts.has(hostname) && pathname !== "/",
  };
}
