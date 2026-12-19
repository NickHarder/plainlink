/**
 * Paid Link's mark on the page: a small "Paid" pill placed right after a link that earns the
 * writer a commission. It lives in a shadow root, so the page's styles cannot reach it and
 * it cannot restyle the page; the host carries its few layout rules inline with `!important`, since
 * a page's rule on the tag name would beat `:host`. It is not a tab stop. A screen reader hears
 * "Paid link, <program>" right after the link; hovering shows one sentence (docs/PLAN.md, Phase 18).
 * Content scripts have no custom element registry, so the element stays undefined: an autonomous
 * custom element's name is all `attachShadow` needs.
 */
import { translate } from "./i18n/messages.ts";

/** The mark's tag name: a valid custom element name no page is likely to use. */
export const paidMarkTagName = "plainlink-paid-mark";

/**
 * The pill's look, in the family's colors: Plainlink's green on mint, about 5.6:1, and the mint on
 * deep green in a dark page. Fixed pixel sizes, so the pill does not swell inside a heading; in
 * forced colors it takes the system's colors with a border.
 */
const markStyleSheet = `
.pill {
  display: inline-block;
  padding: 1px 5px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: #e3f1ea;
  color: #0b6e4f;
  font: 700 11px/14px system-ui, -apple-system, "Segoe UI", sans-serif;
  letter-spacing: 0.02em;
  text-transform: none;
  text-decoration: none;
  white-space: nowrap;
  cursor: help;
}
@media (prefers-color-scheme: dark) {
  .pill { background: #17352c; color: #5fd3a6; }
}
@media (forced-colors: active) {
  .pill { border-color: CanvasText; background: Canvas; color: CanvasText; }
}
.spoken {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
`;

/** The host's layout, inline so the page cannot override it. */
const hostInlineStyle = [
  "all: initial !important",
  "display: inline-block !important",
  "vertical-align: middle !important",
  "margin: 0 0 0 0.35em !important",
  "line-height: 0 !important",
].join("; ");

/**
 * Make one mark for a link's program.
 *
 * @param programName - The program that pays, such as "Amazon Associates".
 * @returns The mark element, ready to go after the link.
 */
export function createPaidMark(programName: string): HTMLElement {
  const markHost = document.createElement(paidMarkTagName);
  markHost.setAttribute("style", hostInlineStyle);
  markHost.dataset.program = programName;
  const shadowRoot = markHost.attachShadow({ mode: "open" });
  const styleElement = document.createElement("style");
  styleElement.textContent = markStyleSheet;
  const pill = document.createElement("span");
  pill.className = "pill";
  pill.title = translate("paidMarkHover", programName);
  // The visible word is hidden from screen readers; the spoken text says it in full instead.
  const visibleWord = document.createElement("span");
  visibleWord.setAttribute("aria-hidden", "true");
  visibleWord.textContent = translate("paidMark");
  const spokenText = document.createElement("span");
  spokenText.className = "spoken";
  spokenText.textContent = translate("paidMarkSpoken", programName);
  pill.append(visibleWord, spokenText);
  shadowRoot.append(styleElement, pill);
  return markHost;
}

/** Whether an element is one of Paid Link's marks. */
export function isPaidMark(element: Element): boolean {
  return element.localName === paidMarkTagName;
}
