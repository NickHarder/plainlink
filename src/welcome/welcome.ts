/**
 * The welcome page, opened once on a first install: what Plainlink does, why it asks to read
 * and change data on every site, what to do when a site breaks, and the shortcut. All its words
 * come from the translations, in the browser's language.
 */
import { brandHeader } from "../brand-header.ts";
import { ExtensionPageError } from "../errors.ts";
import { exampleAddress, privacyPolicyAddress, reportProblemAddress } from "../family-links.ts";
import { type MessageKey, translate } from "../i18n/messages.ts";

/** The command whose shortcut the page shows (src/manifest.ts `commands`). */
const copyPageLinkCommandName = "copy-clean-page-link";

/**
 * The shortcut as the browser has it, in the computer's own notation. None is shown when another
 * extension had taken it, or the user removed it: naming one that does nothing would be untrue.
 */
async function addShortcutTo(copyLine: HTMLElement): Promise<void> {
  const commands = await chrome.commands.getAll();
  const shortcut = commands.find(({ name }) => name === copyPageLinkCommandName)?.shortcut;
  if (shortcut !== undefined && shortcut !== "") {
    copyLine.append(` ${translate("welcomeShortcut", shortcut)}`);
  }
}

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

/** The two trackers on the example link. */
const exampleTrackers = "?utm_source=example&fbclid=example";

/** An example link, its trackers struck through, that opens as any link does. */
function trySection(): HTMLElement {
  const section = document.createElement("section");
  const exampleLine = document.createElement("p");
  const exampleCode = document.createElement("code");
  const struckTrackers = document.createElement("del");
  struckTrackers.textContent = exampleTrackers;
  exampleCode.append(exampleAddress.replace("https://", ""), struckTrackers);
  exampleCode.classList.add("example-address");
  exampleLine.append(exampleCode);
  const tryLink = translatedElement("a", "welcomeTryButton", "try-link");
  tryLink.setAttribute("href", `${exampleAddress}${exampleTrackers}`);
  tryLink.setAttribute("target", "_blank");
  tryLink.setAttribute("rel", "noreferrer");
  tryLink.classList.add("button", "primary");
  const pinLine = translatedElement("p", "welcomePin");
  pinLine.classList.add("muted");
  section.append(
    translatedElement("h2", "welcomeTryHeading"),
    exampleLine,
    translatedElement("p", "welcomeTry"),
    tryLink,
    pinLine,
  );
  return section;
}

/** Write the page. */
function renderWelcomePage(): void {
  const root = document.getElementById("welcome-root");
  if (root === null) {
    throw new ExtensionPageError("welcome.html has no #welcome-root; rebuild the extension.");
  }
  document.documentElement.lang = chrome.i18n.getUILanguage();
  document.title = translate("welcomeTitle");
  const copyLine = translatedElement("li", "welcomeWhatCopy", "shortcut");
  void addShortcutTo(copyLine);
  const whatList = document.createElement("ul");
  whatList.classList.add("plain-list");
  whatList.append(
    translatedElement("li", "welcomeWhatClean"),
    translatedElement("li", "welcomeWhatSkip"),
    translatedElement("li", "welcomeWhatPaid", "what-paid"),
    translatedElement("li", "welcomeWhatAddress"),
    translatedElement("li", "welcomeWhatScanner"),
    copyLine,
  );
  const settingsButton = translatedElement("button", "welcomeOpenSettings", "open-settings");
  settingsButton.addEventListener("click", () => {
    void chrome.tabs.create({ url: chrome.runtime.getURL("popup.html?page=settings") });
  });
  root.append(
    brandHeader(translate("welcomeTitle")),
    translatedElement("p", "welcomeIntro"),
    trySection(),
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
