/**
 * The clipboard write: `execCommand("copy")` through a hidden text area, the one route that
 * reaches the clipboard from an extension's own document without a user gesture in it
 * (docs/audit/architecture.md, ARCH-05). Chrome runs it in the offscreen document; Firefox, which
 * has none, in its event page (ARCHITECTURE.md, AD-06).
 *
 * @param text - The text to copy.
 * @returns Whether the browser reported the copy done.
 */
export function copyToClipboard(text: string): boolean {
  const copyArea = document.createElement("textarea");
  copyArea.value = text;
  document.body.append(copyArea);
  copyArea.select();
  const didCopy = document.execCommand("copy");
  copyArea.remove();
  return didCopy;
}
