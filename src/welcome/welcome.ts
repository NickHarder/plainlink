/**
 * The welcome page, opened once on a first install: what Plainlink does, why it asks to read
 * and change data on every site, what to do when a site breaks, and the shortcut. All its words
 * come from the translations, in the browser's language.
 */
import { brandHeader } from "../brand-header.ts";
import { ExtensionPageError } from "../errors.ts";
import { privacyPolicyAddress, reportProblemAddress } from "../family-links.ts";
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

/** Write the page. */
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
    translatedElement("li", "welcomeWhatPaid", "what-paid"),
    translatedElement("li", "welcomeWhatCopy", "shortcut", suggestedShortcut),
  );
  const settingsButton = translatedElement("button", "welcomeOpenSettings", "open-settings");
  settingsButton.addEventListener("click", () => {
    void chrome.tabs.create({ url: chrome.runtime.getURL("popup.html?page=settings") });
  });
  root.append(
    brandHeader(translate("welcomeTitle")),
    translatedElement("p", "welcomeIntro"),
    translatedElement("h2", "welcomeWhatHeading"),
    whatList,
    translatedElement("h2", "welcomeWhyHeading"),
    translatedElement("p", "welcomeWhy", "why-all-sites"),
    translatedElement("h2", "welcomeBrokeHeading"),
    translatedElement("p", "welcomeBroke"),
    settingsButton,
    welcomeFooter(),
  );
}

/** The family's foot on the welcome page: the privacy policy and where to report a problem. */
function welcomeFooter(): HTMLElement {
  const footer = document.createElement("footer");
  for (const [messageKey, address, testId] of [
    ["privacy", privacyPolicyAddress, "privacy-link"],
    ["reportProblem", reportProblemAddress, "report-problem"],
  ] as const) {
    const link = translatedElement("a", messageKey, testId);
    link.setAttribute("href", address);
    link.setAttribute("target", "_blank");
    link.setAttribute("rel", "noreferrer");
    footer.append(link);
  }
  return footer;
}

renderWelcomePage();
