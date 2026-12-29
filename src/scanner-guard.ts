/**
 * The guard on public link scanners (src/rules/link-scanners.ts), and only there. When the user
 * pastes or drops a link that works like a password, it holds it back before the page sees it, and
 * asks: put in only the site's address, the whole link, or nothing. A scan others can look through
 * would hand them the link. It reads only what is being pasted, keeps nothing and sends nothing.
 * It does nothing while Plainlink is paused or turned off for the site.
 */
import { parsePreferences, preferencesStorageKey } from "./core/preferences.ts";
import { type SecretLink, secretLinkIn, withSecretLinksCutToSite } from "./core/secret-link.ts";
import { isSiteOff, parseSiteSettings, siteSettingsStorageKey } from "./core/settings.ts";
import { type MessageKey, translate } from "./i18n/messages.ts";

/** The question's look: the family's green on cream, and its dark pair. */
const questionStyleSheet = `
dialog {
  box-sizing: border-box;
  width: min(440px, calc(100vw - 32px));
  padding: 20px;
  border: 1px solid #e4ded1;
  border-radius: 12px;
  background: #f5f1e8;
  color: #1f2430;
  font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif;
  text-align: start;
  box-shadow: 0 12px 40px rgb(0 0 0 / 30%);
}
dialog::backdrop { background: rgb(0 0 0 / 45%); }
h2 { margin: 0 0 8px; font-size: 18px; line-height: 1.3; }
p { margin: 0 0 12px; overflow-wrap: anywhere; }
code { font: 13px/1.4 ui-monospace, Menlo, Consolas, monospace; }
.choices { display: flex; flex-direction: column; gap: 8px; }
button {
  padding: 9px 14px;
  border: 1px solid #0b6e4f;
  border-radius: 8px;
  background: transparent;
  color: #0b6e4f;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
button.primary { background: #0b6e4f; color: #fff; }
button:focus-visible { outline: 3px solid #3b6fd8; outline-offset: 2px; }
.from { margin: 12px 0 0; font-size: 12px; opacity: 0.8; }
@media (prefers-color-scheme: dark) {
  dialog { border-color: #2b4038; background: #141a28; color: #e9e7e2; }
  button { border-color: #5fd3a6; color: #5fd3a6; }
  button.primary { background: #5fd3a6; color: #10201a; }
}
`;

/** Whether the guard is on: not paused, and the site not turned off. */
let isGuarding = false;

/** Read whether the guard is wanted here. */
async function readWhetherGuarding(): Promise<void> {
  const storedItems = await chrome.storage.local.get([
    siteSettingsStorageKey,
    preferencesStorageKey,
  ]);
  isGuarding =
    !parsePreferences(storedItems[preferencesStorageKey]).isPaused &&
    !isSiteOff(parseSiteSettings(storedItems[siteSettingsStorageKey]), location.hostname);
}

/** Put text where the user was about to paste it, as if typed, so the page hears of it. */
function insertInto(field: EventTarget | undefined, text: string): void {
  if (field instanceof HTMLElement) {
    // Closing the question gave the field its focus back, but a click on a button took the cursor
    // out of it; only focus that is new brings the cursor back where it was.
    field.blur();
    field.focus();
    document.execCommand("insertText", false, text);
  }
}

/** Make an element with text. */
function elementWithText(tagName: string, text: string): HTMLElement {
  const element = document.createElement(tagName);
  element.textContent = text;
  return element;
}

/**
 * Ask what to do with a link held back. Closing the question, by Escape too, puts in nothing.
 *
 * @param secretLink - The link and the part of it that works like a password.
 * @param heldText - All that was being pasted.
 * @param field - Where it was being pasted.
 */
function ask(secretLink: SecretLink, heldText: string, field: EventTarget | undefined): void {
  const questionHost = document.createElement("plainlink-question");
  // Closed so an untrusted link-scanner page cannot inspect the secret hint or tamper with buttons.
  const shadowRoot = questionHost.attachShadow({ mode: "closed" });
  const styleElement = document.createElement("style");
  styleElement.textContent = questionStyleSheet;
  const dialog = document.createElement("dialog");
  dialog.lang = chrome.i18n.getUILanguage();
  const heading = elementWithText("h2", translate("secretLinkHeading"));
  heading.id = "heading";
  dialog.setAttribute("aria-labelledby", heading.id);
  const choices = document.createElement("div");
  choices.className = "choices";
  const addChoice = (messageKey: MessageKey, choice: string, textToInsert?: string): void => {
    const button = elementWithText("button", translate(messageKey));
    button.dataset.choice = choice;
    button.addEventListener("click", (event) => {
      if (!event.isTrusted) {
        return; // The page's own script pressed it: the answer is the user's to give.
      }
      dialog.close();
      if (textToInsert !== undefined) {
        insertInto(field, textToInsert);
      }
    });
    choices.append(button);
  };
  addChoice("secretLinkSiteOnly", "site-only", withSecretLinksCutToSite(heldText));
  addChoice("secretLinkWhole", "whole-link", heldText);
  addChoice("secretLinkCancel", "cancel");
  choices.firstElementChild?.classList.add("primary");
  const secretPart = elementWithText("p", "");
  secretPart.append(elementWithText("code", secretLink.secretPart));
  const fromLine = elementWithText("p", "Plainlink");
  fromLine.className = "from";
  dialog.append(
    heading,
    elementWithText("p", translate("secretLinkWhy", location.hostname.replace(/^www\./, ""))),
    secretPart,
    choices,
    fromLine,
  );
  dialog.addEventListener("close", () => questionHost.remove());
  shadowRoot.append(styleElement, dialog);
  document.documentElement.append(questionHost);
  dialog.showModal();
}

/** Hold back a paste or a drop that carries such a link, before any of the page's handlers. */
function holdBackSecretLink(event: Event, transfer: DataTransfer | null): void {
  const heldText = transfer?.getData("text/plain") ?? "";
  const secretLink = isGuarding && event.isTrusted ? secretLinkIn(heldText) : undefined;
  if (secretLink === undefined) {
    return;
  }
  event.preventDefault();
  event.stopImmediatePropagation();
  ask(secretLink, heldText, event.composedPath()[0]);
}

// On the window, from the start of the page, so this runs before the page's own handlers.
window.addEventListener("paste", (event) => holdBackSecretLink(event, event.clipboardData), {
  capture: true,
});
window.addEventListener("drop", (event) => holdBackSecretLink(event, event.dataTransfer), {
  capture: true,
});
chrome.storage.onChanged.addListener(() => void readWhetherGuarding());
void readWhetherGuarding();
