/**
 * The offscreen document's script: the one place the extension writes the clipboard. Chrome lets
 * only `execCommand("copy")` in an offscreen document reach it from the background
 * (docs/audit/architecture.md, ARCH-05). It answers one message, and only the extension's own.
 */

/** Copy text to the clipboard through a hidden text area. */
function copyToClipboard(text: string): boolean {
  const copyArea = document.createElement("textarea");
  copyArea.value = text;
  document.body.append(copyArea);
  copyArea.select();
  const didCopy = document.execCommand("copy");
  copyArea.remove();
  return didCopy;
}

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) {
    return false;
  }
  if (
    typeof message === "object" &&
    message !== null &&
    "type" in message &&
    message.type === "copy-to-clipboard" &&
    "text" in message &&
    typeof message.text === "string"
  ) {
    sendResponse(copyToClipboard(message.text));
  }
  return false;
});
