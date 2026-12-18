/**
 * The extension family's header, the same at the top of the popup, the settings page and the
 * welcome page: Plainlink's icon beside the page's heading, over a hairline (src/popup/popup.css).
 */

/** The icon file the header shows; the 32 pixel one stays sharp at 20 and 40 CSS pixels. */
const headerIconFile = "icons/icon-32.png";

/** The icon's drawn size in the popup, in CSS pixels; the pages draw it larger in CSS. */
const headerIconSizeInPixels = 20;

/**
 * Make the header: the icon, then the heading.
 *
 * @param headingText - The page's heading, already translated.
 * @returns A `<header class="brand">` holding the icon and an `<h1>`.
 */
export function brandHeader(headingText: string): HTMLElement {
  const header = document.createElement("header");
  header.classList.add("brand");
  const icon = document.createElement("img");
  icon.src = headerIconFile;
  icon.alt = "";
  icon.width = headerIconSizeInPixels;
  icon.height = headerIconSizeInPixels;
  const heading = document.createElement("h1");
  heading.textContent = headingText;
  header.append(icon, heading);
  return header;
}
