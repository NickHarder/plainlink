/**
 * The welcome page, opened once on a first install: a link before and after, how to pin the
 * icon, what Plainlink does, what to do when a site breaks, the shortcut, and why Chrome says it
 * can read and change data on every site. All its words
 * come from the translations, in the browser's language.
 */
import { ExtensionPageError } from "../errors.ts";
import { type MessageKey, translate } from "../i18n/messages.ts";

/** The suggested shortcut, shown to the user (src/manifest.ts `commands`). */
const suggestedShortcut = "Alt+Shift+C";

/** An element holding a translated message, with an optional test id. */
function translatedElement(
  tagName: string,
  messageKey: MessageKey,
  testId?: string,
  ...substitutions: string[]
): HTMLElement {
  const element = document.createElement(tagName);
  element.textContent = translate(messageKey, ...substitutions);
  if (testId !== undefined) {
    element.dataset.testid = testId;
  }
  return element;
}

/** A link with tracking tags, and what Plainlink makes of it, shown as an example. */
const exampleTrackedLink = "https://news.example/story?utm_source=newsletter&fbclid=IwAR0x";
const exampleCleanLink = "https://news.example/story";

/** The before-and-after example: a link with tracking tags, and the same link clean. */
function exampleBox(): HTMLElement {
  const box = document.createElement("div");
  box.classList.add("example");
  const afterCode = document.createElement("code");
  afterCode.textContent = exampleCleanLink;
  afterCode.classList.add("after");
  afterCode.dataset.testid = "example-after";
  const beforeCode = document.createElement("code");
  beforeCode.textContent = exampleTrackedLink;
  box.append(
    translatedElement("span", "welcomeBefore"),
    beforeCode,
    translatedElement("span", "welcomeAfter"),
    afterCode,
  );
  return box;
}

/** Write the page: what changed, how to pin it, what it does, what to do if a site breaks, why. */
function renderWelcomePage(): void {
  const root = document.getElementById("welcome-root");
  if (root === null) {
    throw new ExtensionPageError("welcome.html has no #welcome-root; rebuild the extension.");
  }
  document.documentElement.lang = chrome.i18n.getUILanguage();
  const whatList = document.createElement("ul");
  whatList.classList.add("plain-list");
  whatList.append(
    translatedElement("li", "welcomeWhatClean"),
    translatedElement("li", "welcomeWhatSkip"),
    translatedElement("li", "welcomeWhatCopy", "shortcut", suggestedShortcut),
  );
  const settingsButton = translatedElement("button", "welcomeOpenSettings", "open-settings");
  settingsButton.addEventListener("click", () => {
    void chrome.tabs.create({ url: chrome.runtime.getURL("popup.html?page=settings") });
  });
  root.append(
    translatedElement("h1", "welcomeTitle"),
    translatedElement("p", "welcomeIntro"),
    exampleBox(),
    translatedElement("h2", "welcomePinHeading"),
    translatedElement("p", "welcomePin", "pin-step"),
    translatedElement("h2", "welcomeWhatHeading"),
    whatList,
    translatedElement("h2", "welcomeBrokeHeading"),
    translatedElement("p", "welcomeBroke"),
    translatedElement("h2", "welcomeWhyHeading"),
    translatedElement("p", "welcomeWhy", "why-all-sites"),
    settingsButton,
  );
}

renderWelcomePage();
