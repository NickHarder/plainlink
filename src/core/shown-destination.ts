/**
 * X (Twitter) sends every link through its own short address, `t.co`, but writes the destination in
 * the link's text: part of it hidden, and a "…" after it. Where the whole address is there, the
 * link can go straight to it, without asking `t.co` anything. Any doubt leaves the link as it is,
 * and `t.co` still works.
 */

/** X's own short address. */
const shortHostOfX = "t.co";

/** The sites whose pages write a `t.co` link's destination in its text. */
const hostsOfX: ReadonlySet<string> = new Set([
  "x.com",
  "www.x.com",
  "mobile.x.com",
  "twitter.com",
  "www.twitter.com",
  "mobile.twitter.com",
]);

/** The mark X puts after an address it does not show whole. */
const cutMark = "…";

/** One piece of a link's text, and whether the page hides it from screen readers. */
export interface LinkTextPart {
  readonly text: string;
  readonly isHidden: boolean;
}

/** Whether a page is one of X's, whose short links say where they go. */
export function isPageOfX(pageHostname: string): boolean {
  return hostsOfX.has(pageHostname);
}

/** Whether a link goes through X's short address. */
export function isShortLinkOfX(linkHostname: string): boolean {
  return linkHostname === shortHostOfX;
}

/**
 * The destination a `t.co` link's own text gives, or `undefined` when the text is not surely one
 * whole address.
 *
 * @param textParts - The link's text, piece by piece, as X lays it out.
 * @returns The absolute http(s) address.
 */
export function shownDestinationOf(textParts: readonly LinkTextPart[]): string | undefined {
  const writtenParts = textParts.filter((textPart) => textPart.text.trim() !== "");
  const isCutForShow = writtenParts.at(-1)?.text.trim() === cutMark;
  // The mark comes after the hidden rest of the address. Without that rest, the text is cut short.
  if (isCutForShow && writtenParts.at(-2)?.isHidden !== true) {
    return undefined;
  }
  const addressText = (isCutForShow ? writtenParts.slice(0, -1) : writtenParts)
    .map((textPart) => textPart.text)
    .join("")
    .trim();
  if (
    !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(addressText) ||
    addressText.includes(cutMark) ||
    !URL.canParse(addressText)
  ) {
    return undefined;
  }
  const destination = new URL(addressText);
  return isShortLinkOfX(destination.hostname) || destination.username !== ""
    ? undefined
    : destination.href;
}
