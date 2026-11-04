/**
 * "Copy clean links" on selected text: every absolute http(s) link in the text is rewritten and
 * cleaned as "Copy clean link" would, and every other character is kept, so a paragraph or a
 * list of links can be shared clean in one go. Closing punctuation after a link stays outside it.
 */
import type { TrackingRuleData } from "../rules/data.ts";
import { cleanForSite } from "./clean-url.ts";
import { rewriteLink } from "./rewrite.ts";
import type { SiteSettings } from "./settings.ts";

/**
 * An http(s) link in running text: up to the first space, quote, angle bracket, or character a
 * URL never holds unencoded (anything past ASCII), so words written right after a link, such as
 * "，然后" or "—see below", stay words (the review of 2026-11-04).
 */
const linkInTextPattern = /\bhttps?:\/\/[^\s<>"'`\u0080-\uffff]+/g;

/** Punctuation that closes a sentence or a bracket, never the end of a link. */
const trailingPunctuationPattern = /[.,;:!?)\]}]+$/;

/** The text with every link cleaned, and how many links changed. */
export interface CleanedText {
  readonly text: string;
  readonly cleanedLinkCount: number;
}

/**
 * Clean every link in a piece of text.
 *
 * @param text - The selected text.
 * @param ruleData - The rule data.
 * @param siteSettings - The user's settings; the off switch is ignored, as for "Copy clean link".
 * @returns The text with each link cleaned, and the count of links that changed.
 */
export function cleanLinksInText(
  text: string,
  ruleData: TrackingRuleData,
  siteSettings: SiteSettings,
): CleanedText {
  let cleanedLinkCount = 0;
  const cleanedText = text.replaceAll(linkInTextPattern, (matchedText) => {
    const trailingPunctuation = trailingPunctuationPattern.exec(matchedText)?.[0] ?? "";
    const linkText = matchedText.slice(0, matchedText.length - trailingPunctuation.length);
    if (!URL.canParse(linkText)) {
      return matchedText;
    }
    const cleanLink =
      rewriteLink(linkText, ruleData, siteSettings, { honourSitesOff: false }) ??
      cleanForSite(linkText, ruleData, siteSettings).url;
    if (cleanLink === linkText) {
      return matchedText;
    }
    cleanedLinkCount += 1;
    return `${cleanLink}${trailingPunctuation}`;
  });
  return { text: cleanedText, cleanedLinkCount };
}
