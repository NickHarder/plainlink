/**
 * What a screen reader is told after an action: one quiet line, outside the parts of the page that
 * are drawn again, since a region that is replaced is not read out.
 */

/** The page's live region, made on first use. */
let liveRegion: HTMLElement | undefined;

/** Put the live region on the page. It has to be there before the first thing it says. */
export function prepareLiveRegion(): HTMLElement {
  if (liveRegion === undefined) {
    liveRegion = document.createElement("div");
    liveRegion.setAttribute("role", "status");
    liveRegion.classList.add("visually-hidden");
    document.body.append(liveRegion);
  }
  return liveRegion;
}

/**
 * Have a screen reader say something.
 *
 * @param text - The words, already translated.
 */
export function announce(text: string): void {
  prepareLiveRegion().textContent = text;
}
