/**
 * Copy additions: what a page adds to text the user copies. Some sites listen for the copy and
 * replace what goes on the clipboard with the selection plus a trailer ("Read more at
 * https://site.example/story?utm_source=copy"), or with invisible characters woven in to trace
 * where a quote was taken from. Plainlink gives the user back what they selected.
 *
 * It undoes only an addition: the page's text must still hold the whole selection, with a credit or
 * a link put before or after it, or invisible characters put inside it. Anything else a page puts
 * on the clipboard is left alone: a notes app that copies "- item" for the item selected, an
 * editor copying its own model, a "copy as Markdown" button.
 */

/** What a credit line holds: an address, a copyright mark, or words that send the reader back. */
const creditPattern =
  /https?:\/\/|\bwww\.|©|\bcopyright\b|\ball rights reserved\b|\bread more\b|\bsource\s*:|\bvia\s+\S+\.\S/i;

/**
 * Characters that show nothing and carry nothing a reader needs in copied text. The joiners that
 * build emoji and the scripts that need them (U+200C, U+200D) are not here.
 */
const invisibleCharacterPattern = /[\u200B\u2060\uFEFF\u2061-\u2064\u180E]/g;

/** Every run of whitespace, for comparing text as a reader sees it. */
const whitespaceRunPattern = /\s+/g;

/** Text as a reader sees it: no invisible characters, whitespace folded, ends trimmed. */
function readableTextOf(text: string): string {
  return text
    .replaceAll(invisibleCharacterPattern, "")
    .replaceAll(whitespaceRunPattern, " ")
    .trim();
}

/**
 * Say what the clipboard should hold instead of what the page put there, if the page added to
 * the selection.
 *
 * @param pageText - The plain text the page's copy handler put on the clipboard.
 * @param selectedText - The text the user selected, as the browser reads the selection.
 * @param pageHostname - The page's hostname: a page's own name in the addition is a credit too.
 * @returns The selection without the page's additions, or undefined to leave the page's text.
 */
export function textWithoutCopyAdditions(
  pageText: string,
  selectedText: string,
  pageHostname: string,
): string | undefined {
  const readableSelection = readableTextOf(selectedText);
  if (readableSelection.length === 0 || pageText === selectedText) {
    return undefined;
  }
  const hasInvisibleCharacters = pageText.match(invisibleCharacterPattern) !== null;
  const readablePageText = readableTextOf(pageText);
  const selectionIndex = readablePageText.indexOf(readableSelection);
  const addedText =
    selectionIndex === -1
      ? ""
      : `${readablePageText.slice(0, selectionIndex)} ${readablePageText.slice(selectionIndex + readableSelection.length)}`;
  const siteName = pageHostname.replace(/^www\./, "").toLowerCase();
  const addsAroundTheSelection =
    creditPattern.test(addedText) ||
    (siteName !== "" && addedText.toLowerCase().includes(siteName));
  const addsOnlyInvisibleCharacters =
    hasInvisibleCharacters && readablePageText === readableSelection;
  if (!addsAroundTheSelection && !addsOnlyInvisibleCharacters) {
    return undefined;
  }
  return selectedText.replaceAll(invisibleCharacterPattern, "");
}
