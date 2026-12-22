/**
 * The popup: shows how many links were cleaned on this tab and what was removed, or why nothing
 * can be, and turns the site off or on. It reads the tab's tally from `storage.session` and writes
 * the settings to `storage.local` (a site off, a name kept on it, the user's own names); the
 * background rewrites the rules from them. The popup keeps to this tab, the pause and links to the
 * settings page and the project's issue forms; the settings page (`?page=settings`) holds the
 * count-on-button choice, "Test a link", the lists of sites off and names kept, the user's own
 * names, and the settings file's export and import. `?tab=<id>` opens
 * it for a given tab, as the e2e specs do; otherwise it is for the active tab.
 */

import { brandHeader } from "../brand-header.ts";
import { cleanForSite } from "../core/clean-url.ts";
import { customNameRefusal } from "../core/custom-name-refusal.ts";
import { explainLink, type LinkExplanation } from "../core/explain-link.ts";
import { isLetThrough } from "../core/insistence.ts";
import {
  parseTrimmedFor,
  trimmedForStorageKey,
  trimmedForStorageKeyPrefix,
} from "../core/page-address.ts";
import {
  type PaidLinkCounts,
  type PaidLinkSummary,
  summarizePaidLinks,
} from "../core/paid-link.ts";
import { buildPopupView, type PopupView } from "../core/popup-view.ts";
import {
  lifetimeCleanedCountStorageKey,
  type Preferences,
  parseLifetimeCount,
  parsePreferences,
  preferencesStorageKey,
} from "../core/preferences.ts";
import { rewriteLink } from "../core/rewrite.ts";
import {
  isSiteOff,
  keptParameterNamesOn,
  parseSiteSettings,
  type SiteSettings,
  siteNameOf,
  siteSettingsStorageKey,
  sitesMakingHostOff,
  withCustomParameterAdded,
  withCustomParameterRemoved,
  withParameterDropped,
  withParameterDroppedOnSite,
  withParameterKept,
  withSiteOff,
  withSiteOn,
} from "../core/settings.ts";
import {
  parseSettingsFile,
  serializeSettingsFile,
  summaryOfSettings,
} from "../core/settings-file.ts";
import { isPlainRecord } from "../core/stored-shapes.ts";
import {
  isCircling,
  parseTabTally,
  tallyStorageKey,
  tallyStorageKeyPrefix,
} from "../core/tally.ts";
import { ExtensionPageError } from "../errors.ts";
import { privacyPolicyAddress, reportProblemAddress } from "../family-links.ts";
import { type MessageKey, translate } from "../i18n/messages.ts";
import { announce, prepareLiveRegion } from "../live-region.ts";
import { trackingRuleData } from "../rules/data.ts";
import { trackerOwnerOf } from "../rules/tracker-owners.ts";

/** The tab the popup is about. */
async function tabOfPopup(): Promise<chrome.tabs.Tab | undefined> {
  const requestedTabId = Number(new URLSearchParams(location.search).get("tab"));
  if (Number.isInteger(requestedTabId) && requestedTabId > 0) {
    return chrome.tabs.get(requestedTabId);
  }
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return activeTab;
}

/**
 * Name a button for screen readers and voice control by its visible text and what it acts on,
 * "Keep here: si on www.youtube.com": the name starts with the words a user sees and says.
 */
function nameButtonFor(button: HTMLElement, actedOn: string): void {
  button.setAttribute("aria-label", `${button.textContent ?? ""}: ${actedOn}`);
}

/** Make an element with text and an optional test id. */
function elementWithText(tagName: string, text: string, testId?: string): HTMLElement {
  const element = document.createElement(tagName);
  element.textContent = text;
  if (testId !== undefined) {
    element.dataset.testid = testId;
  }
  return element;
}

/** Writes numbers as the browser's language does: 1,284 or 1.284. */
const numberFormat = new Intl.NumberFormat(chrome.i18n.getUILanguage());

/** Put a number and the words after it on a line: one wording for 1, one for every other number. */
function countLine(
  count: number,
  numberTag: "span" | "strong",
  wordsForOne: MessageKey,
  wordsForMany: MessageKey,
  testId: string,
): HTMLElement {
  const line = document.createElement("p");
  line.append(
    elementWithText(numberTag, numberFormat.format(count), testId),
    ` ${translate(count === 1 ? wordsForOne : wordsForMany)}`,
  );
  return line;
}

/** An input with its button, which Enter presses too. */
function inputRowWithButton(
  input: HTMLInputElement,
  button: HTMLElement,
  onSubmit: () => void,
): HTMLFormElement {
  const form = document.createElement("form");
  form.classList.add("add-row");
  // The page says what is wrong with an entry itself, in its own words.
  form.noValidate = true;
  form.append(input, button);
  form.addEventListener("submit", (submitEvent) => {
    submitEvent.preventDefault();
    onSubmit();
  });
  return form;
}

/** What the popup's controls do: each one writes new settings. */
interface PopupActions {
  readonly toggleSite: () => void;
  readonly keepName: (parameterName: string) => void;
  readonly dropKeptName: (parameterName: string) => void;
  readonly addCustomName: (parameterName: string) => void;
  readonly refusalOfCustomName: (parameterName: string) => string | undefined;
  readonly copyPageLink: () => Promise<boolean>;
  readonly removeCustomName: (parameterName: string) => void;
  readonly exportSettings: () => void;
  readonly togglePause: () => void;
  readonly turnSiteOn: (host: string) => void;
  readonly dropKeptNameOnSite: (host: string, parameterName: string) => void;
  readonly explain: (pastedText: string) => LinkExplanation;
  readonly setCountOnButton: (showsCountOnButton: boolean) => void;
  readonly setMarksPaidLinks: (marksPaidLinks: boolean) => void;
  readonly importSettingsFrom: (fileText: string) => void;
}

/** The parameters the user added, each with a button to stop removing it, and a field to add one. */
function customNamesSection(
  customNames: readonly string[],
  popupActions: PopupActions,
): HTMLElement {
  const section = document.createElement("section");
  section.append(
    elementWithText("h2", translate("alsoRemoveEverywhere")),
    elementWithText("p", translate("customNamesHint")),
  );
  const list = document.createElement("ul");
  for (const customName of customNames) {
    const item = document.createElement("li");
    const removeButton = elementWithText("button", translate("remove"), "remove-custom-name");
    removeButton.classList.add("inline");
    nameButtonFor(removeButton, customName);
    removeButton.addEventListener("click", () => popupActions.removeCustomName(customName));
    item.append(elementWithText("code", customName, "custom-name"), removeButton);
    list.append(item);
  }
  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.placeholder = translate("parameterNamePlaceholder");
  nameInput.setAttribute("aria-label", translate("parameterNameLabel"));
  nameInput.dataset.testid = "custom-name-input";
  const addButton = elementWithText("button", translate("add"), "add-custom-name");
  addButton.classList.add("inline");
  const refusalLine = elementWithText("p", "");
  refusalLine.classList.add("muted");
  const addRow = inputRowWithButton(nameInput, addButton, () => {
    // UC-07: a refused name is said, never dropped silently.
    const refusal = popupActions.refusalOfCustomName(nameInput.value);
    if (refusal === undefined) {
      const addedName = nameInput.value;
      nameInput.value = "";
      popupActions.addCustomName(addedName);
      return;
    }
    refusalLine.textContent = refusal;
    refusalLine.dataset.testid = "custom-name-refused";
    announce(refusal);
  });
  section.append(list, addRow, refusalLine);
  return section;
}

/** Whether this page is the settings page, opened in a tab, rather than the toolbar popup. */
const isSettingsPage = new URLSearchParams(location.search).get("page") === "settings";
document.body.classList.toggle("settings-page", isSettingsPage);
document.documentElement.lang = chrome.i18n.getUILanguage();
document.title = translate(isSettingsPage ? "settingsTitle" : "popupTitle");
prepareLiveRegion();

/** The link to the project's issue forms. */
function reportProblemLink(): HTMLElement {
  const reportLink = elementWithText("a", translate("reportProblem"), "report-problem");
  reportLink.setAttribute("href", reportProblemAddress);
  reportLink.setAttribute("target", "_blank");
  reportLink.setAttribute("rel", "noreferrer");
  return reportLink;
}

/** A link in the family's foot that opens one of the extension's own pages in a tab. */
function footerPageLink(text: string, pageFile: string, testId: string): HTMLElement {
  const pageLink = elementWithText("a", text, testId);
  pageLink.setAttribute("href", pageFile);
  pageLink.setAttribute("target", "_blank");
  return pageLink;
}

/**
 * The popup's foot, in the family's order: the settings page, how it works (the welcome page), the
 * privacy policy and the link to report a problem. The settings page opens in a tab: a file
 * picker opened from Firefox's toolbar popup closes the popup, and the chosen file would be lost
 * with it.
 */
function popupFooter(): HTMLElement {
  const footer = document.createElement("footer");
  const openSettingsButton = elementWithText(
    "button",
    translate("openSettingsPage"),
    "open-settings-page",
  );
  openSettingsButton.addEventListener("click", () => {
    void chrome.tabs.create({ url: chrome.runtime.getURL("popup.html?page=settings") });
  });
  const privacyLink = elementWithText("a", translate("privacy"), "privacy-link");
  privacyLink.setAttribute("href", privacyPolicyAddress);
  privacyLink.setAttribute("target", "_blank");
  privacyLink.setAttribute("rel", "noreferrer");
  footer.append(
    openSettingsButton,
    footerPageLink(translate("howItWorks"), "welcome.html", "how-it-works"),
    privacyLink,
    reportProblemLink(),
  );
  return footer;
}

/** Export, import with a confirmation, and the link to report a problem, on the settings page. */
function settingsFileSection(popupActions: PopupActions): HTMLElement {
  const section = document.createElement("section");
  const exportButton = elementWithText("button", translate("exportSettings"), "export-settings");
  exportButton.addEventListener("click", popupActions.exportSettings);
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "application/json,.json";
  fileInput.dataset.testid = "import-settings-file";
  fileInput.setAttribute("aria-label", translate("importSettingsFileLabel"));
  fileInput.addEventListener("change", () => {
    const chosenFile = fileInput.files?.[0];
    if (chosenFile !== undefined) {
      void chosenFile.text().then(popupActions.importSettingsFrom);
    }
  });
  const importLabel = elementWithText("label", `${translate("importSettingsLabel")} `);
  importLabel.append(fileInput);
  section.append(
    elementWithText("h2", translate("settingsFile")),
    exportButton,
    importLabel,
    elementWithText("p", "", "import-status"),
    reportProblemLink(),
  );
  return section;
}

/** A removed name, and under it whose tracking it is, where that is known. */
function removedNameWithOwner(parameterName: string): HTMLElement {
  const nameColumn = document.createElement("div");
  nameColumn.append(elementWithText("code", parameterName, "removed-name"));
  const owner = trackerOwnerOf(parameterName);
  if (owner !== undefined) {
    const ownerText = owner.kind === "company" ? owner.name : translate("campaignTag");
    const ownerLine = elementWithText("div", ownerText, "removed-name-owner");
    ownerLine.classList.add("muted", "owner");
    nameColumn.append(ownerLine);
  }
  return nameColumn;
}

/** The list of removed names, each with how many cleanings removed it and a button to keep it. */
function removedNamesList(popupView: PopupView, popupActions: PopupActions): HTMLElement {
  const list = document.createElement("ul");
  for (const removedName of popupView.removedNames) {
    const item = document.createElement("li");
    item.append(
      removedNameWithOwner(removedName.name),
      elementWithText(
        "span",
        translate("removedCount", numberFormat.format(removedName.count)),
        "removed-name-count",
      ),
    );
    if (removedName.isKeepableHere && !popupView.keptNames.includes(removedName.name)) {
      const keepButton = elementWithText("button", translate("keepHere"), "keep-name");
      keepButton.classList.add("inline");
      nameButtonFor(keepButton, translate("nameOnSite", removedName.name, popupView.siteHost));
      keepButton.addEventListener("click", () => popupActions.keepName(removedName.name));
      item.append(keepButton);
    }
    list.append(item);
  }
  return list;
}

/** The names kept on this site, each with a button to stop keeping it. */
function keptNamesList(popupView: PopupView, popupActions: PopupActions): HTMLElement {
  const section = document.createElement("section");
  if (popupView.keptNames.length === 0) {
    return section;
  }
  section.append(elementWithText("p", translate("keptOnSite", popupView.siteHost)));
  const list = document.createElement("ul");
  for (const keptName of popupView.keptNames) {
    const item = document.createElement("li");
    const dropButton = elementWithText("button", translate("removeAgain"), "drop-kept-name");
    dropButton.classList.add("inline");
    nameButtonFor(dropButton, translate("nameOnSite", keptName, popupView.siteHost));
    dropButton.addEventListener("click", () => popupActions.dropKeptName(keptName));
    item.append(elementWithText("code", keptName, "kept-name"), dropButton);
    list.append(item);
  }
  section.append(list);
  const wasRemovedOnThisTab = popupView.removedNames.some(({ name }) =>
    popupView.keptNames.includes(name),
  );
  if (popupView.kind === "cleaning" && wasRemovedOnThisTab) {
    section.append(reopenHint());
  }
  return section;
}

/** A page that was cleaned on its way in stays so until it is opened again. */
function reopenHint(): HTMLElement {
  const hint = elementWithText("p", translate("reopenLink"), "reopen-hint");
  hint.classList.add("muted");
  return hint;
}

/** "Test a link": paste one, see the clean link and what was removed. */
function testLinkSection(popupActions: PopupActions): HTMLElement {
  const section = document.createElement("section");
  section.append(elementWithText("h2", translate("testALink")));
  const linkInput = document.createElement("input");
  linkInput.type = "url";
  linkInput.placeholder = translate("pasteALink");
  linkInput.setAttribute("aria-label", translate("linkToTest"));
  linkInput.dataset.testid = "test-link-input";
  const testButton = elementWithText("button", translate("test"), "test-link-button");
  testButton.classList.add("inline");
  const resultArea = document.createElement("div");
  const inputRow = inputRowWithButton(linkInput, testButton, () => {
    const explanation = popupActions.explain(linkInput.value);
    if (!explanation.isLink) {
      resultArea.replaceChildren(
        elementWithText("p", translate("notAWebLink"), "test-link-refused"),
      );
      announce(translate("notAWebLink"));
      return;
    }
    const removedText =
      explanation.removedNames.length === 0
        ? translate("nothingRemoved")
        : translate("removedNames", explanation.removedNames.join(", "));
    const rewrittenNote = explanation.isRewritten ? ` ${translate("alsoSkipsRedirect")}` : "";
    const shortLinkNote = explanation.isShortLink ? ` ${translate("shortLinkHides")}` : "";
    const resultText = `${removedText}${rewrittenNote}${shortLinkNote}`;
    resultArea.replaceChildren(
      elementWithText("code", explanation.cleanUrl, "test-link-result"),
      elementWithText("p", resultText, "test-link-removed"),
    );
    announce(`${explanation.cleanUrl} ${resultText}`);
  });
  section.append(inputRow, resultArea);
  return section;
}

/** Every site turned off and every kept name, each with a button to undo it. */
function siteListsSection(siteSettings: SiteSettings, popupActions: PopupActions): HTMLElement {
  const section = document.createElement("section");
  section.append(elementWithText("h2", translate("sitesTurnedOff")));
  const sitesOffList = document.createElement("ul");
  for (const disabledHost of siteSettings.disabledHosts) {
    const item = document.createElement("li");
    const turnOnButton = elementWithText("button", translate("turnOn"));
    turnOnButton.classList.add("inline");
    nameButtonFor(turnOnButton, disabledHost);
    turnOnButton.addEventListener("click", () => popupActions.turnSiteOn(disabledHost));
    item.append(elementWithText("span", disabledHost, "site-off-entry"), turnOnButton);
    sitesOffList.append(item);
  }
  if (siteSettings.disabledHosts.length === 0) {
    section.append(elementWithText("p", translate("none")));
  }
  section.append(sitesOffList, elementWithText("h2", translate("parametersKeptOnASite")));
  const keptList = document.createElement("ul");
  for (const [keptHost, keptNames] of Object.entries(siteSettings.keptParameters)) {
    for (const keptName of keptNames) {
      const item = document.createElement("li");
      const dropButton = elementWithText("button", translate("removeAgain"));
      dropButton.classList.add("inline");
      nameButtonFor(dropButton, translate("nameOnSite", keptName, keptHost));
      dropButton.addEventListener("click", () =>
        popupActions.dropKeptNameOnSite(keptHost, keptName),
      );
      item.append(
        elementWithText("span", translate("nameOnSite", keptName, keptHost), "kept-entry"),
        dropButton,
      );
      keptList.append(item);
    }
  }
  if (Object.keys(siteSettings.keptParameters).length === 0) {
    section.append(elementWithText("p", translate("none")));
  }
  section.append(keptList);
  return section;
}

/** The running total, the pause switch and, on the settings page, the count-on-button choice. */
function preferencesSection(
  preferences: Preferences,
  lifetimeCount: number,
  popupActions: PopupActions,
): HTMLElement {
  const section = document.createElement("section");
  if (lifetimeCount > 0) {
    section.append(
      countLine(lifetimeCount, "strong", "oneLifetimeCleaned", "lifetimeCleaned", "lifetime-count"),
    );
  }
  const pauseSwitch = elementWithText(
    "button",
    preferences.isPaused ? translate("resumeCleaning") : translate("pauseEverywhere"),
    "pause-switch",
  );
  pauseSwitch.addEventListener("click", popupActions.togglePause);
  const countCheckbox = document.createElement("input");
  countCheckbox.type = "checkbox";
  countCheckbox.checked = preferences.showsCountOnButton;
  countCheckbox.dataset.testid = "count-on-button";
  countCheckbox.addEventListener("change", () =>
    popupActions.setCountOnButton(countCheckbox.checked),
  );
  const countLabel = document.createElement("label");
  countLabel.append(countCheckbox, document.createTextNode(` ${translate("showCountOnButton")}`));
  const paidCheckbox = document.createElement("input");
  paidCheckbox.type = "checkbox";
  paidCheckbox.checked = preferences.marksPaidLinks;
  paidCheckbox.dataset.testid = "mark-paid-links";
  paidCheckbox.addEventListener("change", () =>
    popupActions.setMarksPaidLinks(paidCheckbox.checked),
  );
  const paidLabel = document.createElement("label");
  paidLabel.append(paidCheckbox, document.createTextNode(` ${translate("markPaidLinks")}`));
  section.append(pauseSwitch);
  if (isSettingsPage) {
    section.append(countLabel, paidLabel);
  }
  return section;
}

/** Render the view: this tab's part, then the settings that hold everywhere. */
function renderPopup(
  popupView: PopupView,
  siteSettings: SiteSettings,
  preferences: Preferences,
  lifetimeCount: number,
  paidLinkSummary: PaidLinkSummary,
  insistence: "none" | "stuck" | "let-through",
  trimmedForCompanies: readonly string[],
  popupActions: PopupActions,
): void {
  const root = document.getElementById("popup-root");
  if (root === null) {
    throw new ExtensionPageError("popup.html has no #popup-root; rebuild the extension.");
  }
  const focusedBefore = focusMarkOf(root);
  const typedBefore = typedTextOf(root);
  root.replaceChildren(
    brandHeader(isSettingsPage ? translate("settingsTitle") : translate("popupTitle")),
  );
  if (preferences.isPaused) {
    root.append(elementWithText("p", translate("pausedNotice"), "paused-notice"));
  }
  if (!isSettingsPage) {
    // The popup is this tab's part, the pause and the way to the settings page: one short screen.
    const tabSection = document.createElement("section");
    root.append(tabSection);
    renderTabSection(
      tabSection,
      popupView,
      { isPaused: preferences.isPaused, insistence },
      popupActions,
    );
    if (popupView.kind === "cleaning" && paidLinkSummary.totalCount > 0) {
      // Under what was cleaned, above the buttons: it is news about this page, not a control.
      const copyPageButton = tabSection.querySelector('[data-testid="copy-page-link"]');
      tabSection.insertBefore(paidLinksLine(paidLinkSummary), copyPageButton);
    }
    if (popupView.kind === "cleaning" && trimmedForCompanies.length > 0) {
      // "No tracking found" would be untrue beside it.
      tabSection.querySelector('[data-testid="nothing-cleaned"]')?.remove();
      const trimmedLine = elementWithText(
        "p",
        translate("addressTrimmedFor", trimmedForCompanies.join(", ")),
        "address-trimmed-for",
      );
      trimmedLine.classList.add("muted");
      tabSection.insertBefore(
        trimmedLine,
        tabSection.querySelector('[data-testid="copy-page-link"]'),
      );
    }
    root.append(
      document.createElement("hr"),
      preferencesSection(preferences, lifetimeCount, popupActions),
      popupFooter(),
    );
    restoreFocus(root, focusedBefore);
    return;
  }
  root.append(
    preferencesSection(preferences, lifetimeCount, popupActions),
    testLinkSection(popupActions),
    siteListsSection(siteSettings, popupActions),
    customNamesSection(siteSettings.customParameters, popupActions),
    settingsFileSection(popupActions),
  );
  restoreTypedText(root, typedBefore);
  restoreFocus(root, focusedBefore);
}

/** Where focus sat before a re-render: the control's test id, else its place among the controls. */
interface FocusMark {
  readonly testId: string | undefined;
  readonly index: number;
}

/** The text fields, whose words a re-render must not lose. */
const textFieldSelector = 'input[type="text"], input[type="url"]';

/** What is typed in each text field, by its test id. */
function typedTextOf(root: HTMLElement): ReadonlyMap<string | undefined, string> {
  return new Map(
    [...root.querySelectorAll<HTMLInputElement>(textFieldSelector)].map((textField) => [
      textField.dataset.testid,
      textField.value,
    ]),
  );
}

/** Put typed words back in their fields after a re-render. */
function restoreTypedText(
  root: HTMLElement,
  typedText: ReadonlyMap<string | undefined, string>,
): void {
  for (const textField of root.querySelectorAll<HTMLInputElement>(textFieldSelector)) {
    textField.value = typedText.get(textField.dataset.testid) ?? "";
  }
}

const focusableSelector = "button, a[href], input, select, textarea";

/** Note which control has focus, so a re-render after a click does not drop it to the page. */
function focusMarkOf(root: HTMLElement): FocusMark | undefined {
  const focused = document.activeElement;
  if (!(focused instanceof HTMLElement) || !root.contains(focused)) return undefined;
  const controls = [...root.querySelectorAll<HTMLElement>(focusableSelector)];
  return { testId: focused.dataset.testid, index: controls.indexOf(focused) };
}

/** Put focus back on the same control (or the one now in its place) after a re-render. */
function restoreFocus(root: HTMLElement, focusMark: FocusMark | undefined): void {
  if (focusMark === undefined) return;
  const controls = [...root.querySelectorAll<HTMLElement>(focusableSelector)];
  const sameControl =
    focusMark.testId === undefined
      ? undefined
      : controls.find((control) => control.dataset.testid === focusMark.testId);
  const target = sameControl ?? controls[Math.min(focusMark.index, controls.length - 1)];
  target?.focus();
}

/**
 * Paid Link's line in the popup: the page's mark, how many paid links this page holds, and who
 * pays, most links first: "Amazon Associates 3 · Skimlinks 1".
 */
function paidLinksLine(paidLinkSummary: PaidLinkSummary): HTMLElement {
  const line = document.createElement("div");
  line.classList.add("paid-links");
  line.dataset.testid = "paid-links";
  const pill = elementWithText("span", translate("paidMark"));
  pill.classList.add("paid-pill");
  pill.setAttribute("aria-hidden", "true");
  const countText = elementWithText(
    "p",
    translate("paidLinksOnPage", numberFormat.format(paidLinkSummary.totalCount)),
    "paid-links-count",
  );
  // Each program and its count stay on one line; the list wraps between programs.
  const programsText = elementWithText("p", "", "paid-links-programs");
  paidLinkSummary.programs.forEach((program, programIndex) => {
    if (programIndex > 0) {
      programsText.append(" · ");
    }
    const programEntry = elementWithText("span", `${program.name} ${program.count}`);
    programEntry.classList.add("nowrap");
    programsText.append(programEntry);
  });
  programsText.classList.add("muted");
  const textColumn = document.createElement("div");
  textColumn.append(countText, programsText);
  line.append(pill, textColumn);
  return line;
}

/** Read a page's answer about its paid links: program names and counts, or none if it is not that. */
function paidLinkCountsOf(answer: unknown): PaidLinkCounts {
  return isPlainRecord(answer)
    ? Object.fromEntries(
        Object.entries(answer).filter(
          (countEntry): countEntry is [string, number] => typeof countEntry[1] === "number",
        ),
      )
    : {};
}

/** Ask the tab's top frame how many paid links it holds; none when it cannot answer. */
async function paidLinkSummaryOfTab(tabId: number): Promise<PaidLinkSummary> {
  const emptySummary: PaidLinkSummary = { totalCount: 0, programs: [] };
  if (tabId < 0) {
    return emptySummary;
  }
  try {
    const answer: unknown = await chrome.tabs.sendMessage(
      tabId,
      { type: "read-paid-links" },
      { frameId: 0 },
    );
    return summarizePaidLinks(paidLinkCountsOf(answer));
  } catch (messageError: unknown) {
    // A page the content script is not in (a browser page, one opened before install) has no
    // answer: the popup shows no paid-links line.
    console.info("Plainlink: no paid-link count from this tab", messageError);
    return emptySummary;
  }
}

/** Render what concerns this tab, with its controls wired to the settings. */
function renderTabSection(
  root: HTMLElement,
  popupView: PopupView,
  popupState: { readonly isPaused: boolean; readonly insistence: "none" | "stuck" | "let-through" },
  popupActions: PopupActions,
): void {
  if (popupView.kind === "not-a-web-page") {
    root.append(elementWithText("p", translate("notAWebPage"), "not-a-web-page"));
    return;
  }
  if (popupView.kind === "no-site-access") {
    const grantButton = elementWithText(
      "button",
      translate("allowOnSite", popupView.siteHost),
      "grant-access",
    );
    grantButton.addEventListener("click", () => {
      // Granted, the popup draws itself again (see the listeners at the end of this file).
      void chrome.permissions.request({ origins: [`*://${popupView.siteHost}/*`] });
    });
    root.append(
      elementWithText("p", translate("notAllowedOnSite", popupView.siteHost), "no-site-access"),
      grantButton,
    );
    return;
  }
  if (popupState.insistence === "let-through" && popupView.kind === "cleaning") {
    root.append(
      elementWithText(
        "p",
        translate("letThroughHere", siteNameOf(popupView.siteHost)),
        "let-through",
      ),
    );
  } else if (popupState.insistence === "stuck" && popupView.kind === "cleaning") {
    root.append(
      elementWithText("p", translate("stuckInRedirects", siteNameOf(popupView.siteHost)), "stuck"),
    );
  } else if (popupView.cleanedLinkCount > 0) {
    const tabCountLine = countLine(
      popupView.cleanedLinkCount,
      "span",
      "oneCleanedOnThisTab",
      "cleanedOnThisTab",
      "cleaned-link-count",
    );
    tabCountLine.firstElementChild?.classList.add("count");
    root.append(tabCountLine, removedNamesList(popupView, popupActions));
  } else if (popupView.kind === "cleaning" && !popupState.isPaused) {
    root.append(elementWithText("p", translate("nothingCleanedYet"), "nothing-cleaned"));
  }
  root.append(keptNamesList(popupView, popupActions));
  const offSitesText = popupView.sitesMakingThisOff.join(", ") || popupView.siteHost;
  if (popupView.kind === "site-off") {
    root.append(elementWithText("p", translate("offOnSites", offSitesText), "site-off"));
    if (popupView.cleanedLinkCount > 0) {
      root.append(reopenHint());
    }
  }
  const switchLabel =
    popupView.kind === "site-off"
      ? translate("turnOnFor", offSitesText)
      : translate("turnOffFor", siteNameOf(popupView.siteHost));
  const siteSwitch = elementWithText("button", switchLabel, "site-switch");
  siteSwitch.addEventListener("click", popupActions.toggleSite);
  root.append(copyPageButton(popupActions), siteSwitch);
}

/** How long the button says how a copy went, in milliseconds. */
const copyResultMilliseconds = 2_000;

/** "Copy clean link of this page": the button itself says how it went, then can be used again. */
function copyPageButton(popupActions: PopupActions): HTMLElement {
  const copyButton = elementWithText("button", translate("menuCopyPageLink"), "copy-page-link");
  copyButton.classList.add("primary");
  copyButton.addEventListener("click", () => {
    void popupActions.copyPageLink().then((didCopy) => {
      const resultText = translate(didCopy ? "copied" : "clipboardRefused");
      copyButton.replaceChildren(
        elementWithText(
          "span",
          resultText,
          didCopy ? "copy-page-link-done" : "copy-page-link-failed",
        ),
      );
      announce(resultText);
      setTimeout(() => {
        copyButton.textContent = translate("menuCopyPageLink");
      }, copyResultMilliseconds);
    });
  });
  return copyButton;
}

/** The number of the newest render asked for: an older one still reading is dropped. */
let newestRenderNumber = 0;

/** What is on the page now, as text to compare. */
let lastDrawnState = "";

/** Read everything the popup needs, and render it when it is not what the page already shows. */
async function showPopup(): Promise<void> {
  newestRenderNumber += 1;
  const renderNumber = newestRenderNumber;
  const tab = await tabOfPopup();
  const tabId = tab?.id ?? -1;
  const sessionItems = await chrome.storage.session.get([
    tallyStorageKey(tabId),
    trimmedForStorageKey(tabId),
  ]);
  const tabUrl = tab?.url ?? "";
  const tabOrigin = URL.canParse(tabUrl) ? new URL(tabUrl).origin : "";
  const isWebOrigin = tabOrigin.startsWith("http://") || tabOrigin.startsWith("https://");
  const hasHostAccess = isWebOrigin
    ? await chrome.permissions.contains({ origins: [`${tabOrigin}/*`] })
    : false;
  const sessionRules = await chrome.declarativeNetRequest.getSessionRules();
  const tally = parseTabTally(sessionItems[tallyStorageKey(tabId)]);
  const trimmedForCompanies = parseTrimmedFor(sessionItems[trimmedForStorageKey(tabId)]);
  const localItems = await chrome.storage.local.get(siteSettingsStorageKey);
  const siteSettings = parseSiteSettings(localItems[siteSettingsStorageKey]);
  const siteHost = isWebOrigin ? new URL(tabUrl).hostname : "";
  const popupView = buildPopupView({
    tabUrl,
    hasHostAccess,
    tally,
    isSiteOff: isSiteOff(siteSettings, siteHost),
    keptNames: keptParameterNamesOn(siteSettings, siteHost),
    sitesMakingThisOff: sitesMakingHostOff(siteSettings, siteHost),
  });
  const storedPreferences = await chrome.storage.local.get([
    preferencesStorageKey,
    lifetimeCleanedCountStorageKey,
  ]);
  const preferences = parsePreferences(storedPreferences[preferencesStorageKey]);
  const lifetimeCount = parseLifetimeCount(storedPreferences[lifetimeCleanedCountStorageKey]);
  const paidLinkSummary = isSettingsPage
    ? { totalCount: 0, programs: [] }
    : await paidLinkSummaryOfTab(tabId);
  if (renderNumber !== newestRenderNumber) {
    return;
  }
  // Drawing the same thing again could take a button away just as it is pressed.
  const insistence = isLetThrough(sessionRules, tabId, siteHost)
    ? "let-through"
    : isCircling(tally, siteHost)
      ? "stuck"
      : "none";
  const drawnState = JSON.stringify([
    tabUrl, // Not shown, but it is what the copy button copies.
    popupView,
    siteSettings,
    preferences,
    lifetimeCount,
    paidLinkSummary,
    insistence,
    trimmedForCompanies,
  ]);
  if (drawnState === lastDrawnState) {
    return;
  }
  lastDrawnState = drawnState;
  renderPopup(
    popupView,
    siteSettings,
    preferences,
    lifetimeCount,
    paidLinkSummary,
    insistence,
    trimmedForCompanies,
    {
      turnSiteOn: (host) => changeSettings((current) => withSiteOn(current, host)),
      dropKeptNameOnSite: (host, parameterName) =>
        changeSettings((current) => withParameterDropped(current, host, parameterName)),
      explain: (pastedText) => explainLink(pastedText, trackingRuleData, siteSettings),
      togglePause: () => changePreferences({ isPaused: !preferences.isPaused }),
      setCountOnButton: (showsCountOnButton) => changePreferences({ showsCountOnButton }),
      setMarksPaidLinks: (marksPaidLinks) => changePreferences({ marksPaidLinks }),
      toggleSite: () =>
        changeSettings((current) =>
          popupView.kind === "site-off"
            ? withSiteOn(current, siteHost)
            : withSiteOff(current, siteNameOf(siteHost)),
        ),
      keepName: (parameterName) =>
        changeSettings((current) => withParameterKept(current, siteHost, parameterName)),
      dropKeptName: (parameterName) =>
        changeSettings((current) => withParameterDroppedOnSite(current, siteHost, parameterName)),
      addCustomName: (parameterName) =>
        changeSettings((current) => withCustomParameterAdded(current, parameterName)),
      refusalOfCustomName: (parameterName) =>
        customNameRefusal(siteSettings, parameterName, trackingRuleData),
      copyPageLink: async () => {
        const cleanPageLink =
          rewriteLink(tabUrl, trackingRuleData, siteSettings, { honourSitesOff: false }) ??
          cleanForSite(tabUrl, trackingRuleData, siteSettings).url;
        return navigator.clipboard.writeText(cleanPageLink).then(
          () => true,
          (clipboardError: unknown) => {
            console.error("Plainlink: the clipboard refused the page's link", clipboardError);
            return false;
          },
        );
      },
      removeCustomName: (parameterName) =>
        changeSettings((current) => withCustomParameterRemoved(current, parameterName)),
      exportSettings: () => downloadSettingsFile(siteSettings),
      importSettingsFrom: (fileText) => showImportChoice(fileText),
    },
  );
}

/**
 * Change the settings as they are now, not as they were when this page was drawn: the popup and the
 * settings page can be open together, and one must not undo the other's change.
 */
async function changeSettings(change: (current: SiteSettings) => SiteSettings): Promise<void> {
  const storedItems = await chrome.storage.local.get(siteSettingsStorageKey);
  const currentSettings = parseSiteSettings(storedItems[siteSettingsStorageKey]);
  await chrome.storage.local.set({ [siteSettingsStorageKey]: change(currentSettings) });
}

/** Change some of the preferences, and leave the others as they are now. */
async function changePreferences(changedPreferences: Partial<Preferences>): Promise<void> {
  const storedItems = await chrome.storage.local.get(preferencesStorageKey);
  const currentPreferences = parsePreferences(storedItems[preferencesStorageKey]);
  await chrome.storage.local.set({
    [preferencesStorageKey]: { ...currentPreferences, ...changedPreferences },
  });
}

/** Save the settings as a file through the browser's own download, with no permission needed. */
function downloadSettingsFile(siteSettings: SiteSettings): void {
  const fileBlob = new Blob([serializeSettingsFile(siteSettings)], { type: "application/json" });
  const blobAddress = URL.createObjectURL(fileBlob);
  const downloadLink = document.createElement("a");
  downloadLink.href = blobAddress;
  downloadLink.download = "plainlink-settings.json";
  downloadLink.click();
  setTimeout(() => URL.revokeObjectURL(blobAddress), 10_000);
}

/** Show what an imported file would set, and apply it only when the user confirms. */
function showImportChoice(fileText: string): void {
  const importStatus = document.querySelector('[data-testid="import-status"]');
  if (importStatus === null) {
    throw new ExtensionPageError("popup.html lost its import status line; rebuild the extension.");
  }
  const fileResult = parseSettingsFile(fileText);
  if (!fileResult.isValid) {
    importStatus.replaceChildren(elementWithText("span", fileResult.reason, "import-refused"));
    announce(fileResult.reason);
    return;
  }
  const applyButton = elementWithText("button", translate("replaceSettings"), "apply-import");
  applyButton.addEventListener("click", () => {
    void changeSettings(() => fileResult.settings).then(async () => {
      // The page draws itself again after the change; this line belongs on the new drawing.
      await showPopup();
      const replacedText = translate("settingsReplaced");
      document
        .querySelector('[data-testid="import-status"]')
        ?.replaceChildren(elementWithText("span", replacedText, "import-done"));
      announce(replacedText);
    });
  });
  const summaryText = translate("fileHolds", summaryOfSettings(fileResult.settings));
  importStatus.replaceChildren(elementWithText("span", summaryText, "import-summary"), applyButton);
  announce(summaryText);
}

// Whatever changes the settings, this page or another, draws the page again; so does access to a
// site granted or taken away, and in the popup, a link cleaned on the tab while it is open.
chrome.storage.onChanged.addListener((changes, areaName) => {
  const isSettingsChange =
    areaName === "local" && (siteSettingsStorageKey in changes || preferencesStorageKey in changes);
  const isTallyChange =
    areaName === "session" &&
    !isSettingsPage &&
    Object.keys(changes).some(
      (storageKey) =>
        storageKey.startsWith(tallyStorageKeyPrefix) ||
        storageKey.startsWith(trimmedForStorageKeyPrefix),
    );
  if (isSettingsChange || isTallyChange) {
    void showPopup();
  }
});
if (!isSettingsPage) {
  // The tab's address changes a moment after its tally does: when the page takes the tab over.
  chrome.tabs.onUpdated.addListener(() => void showPopup());
}
chrome.permissions.onAdded.addListener(() => void showPopup());
chrome.permissions.onRemoved.addListener(() => void showPopup());

void showPopup();
