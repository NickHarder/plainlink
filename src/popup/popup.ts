/**
 * The toolbar popup and the settings page, which share this script. The popup says whether
 * Plainlink is on for the tab's site, how many links it cleaned there and which tags it removed,
 * and offers the few things a user does on a page: copy its clean link, turn the site off, keep a
 * tag the site needs, reload to apply a change, pause. The settings page (`?page=settings`) holds
 * the rest: the running total, the toolbar count, Test a link, the sites turned off and tags let
 * through, the user's own tags, export and import, and links to the source, the privacy policy and
 * the issue forms. It reads the tab's tally from `storage.session` and writes the settings to
 * `storage.local`; the background rewrites the rules from them. `?tab=<id>` opens the popup for a
 * given tab, as the e2e specs do; otherwise it is for the active tab.
 */

import { cleanForSite } from "../core/clean-url.ts";
import { explainLink, type LinkExplanation } from "../core/explain-link.ts";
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
  customNameRefusal,
  isSiteOff,
  parseSiteSettings,
  type SiteSettings,
  siteSettingsStorageKey,
  sitesMakingHostOff,
  withCustomParameterAdded,
  withCustomParameterRemoved,
  withParameterDropped,
  withParameterKept,
  withSiteOff,
  withSiteOn,
} from "../core/settings.ts";
import {
  parseSettingsFile,
  serializeSettingsFile,
  summaryOfSettings,
} from "../core/settings-file.ts";
import { parseTabTally, tallyStorageKey } from "../core/tally.ts";
import { ExtensionPageError } from "../errors.ts";
import { translate } from "../i18n/messages.ts";
import { trackingRuleData } from "../rules/data.ts";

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

/**
 * A note shown after the page re-renders: a change that applies from the next load, access the
 * user declined, or an import that replaced the settings.
 */
type PopupNotice = "none" | "reload" | "access-declined" | "import-done";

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
  readonly importSettingsFrom: (fileText: string) => void;
  readonly reloadTab: () => void;
  readonly requestSiteAccess: () => void;
}

/** Where users report a link not cleaned or a site that broke (docs/guides/maintenance.md). */
const reportProblemAddress = "https://github.com/NickHarder/link-cleaner/issues/new/choose";

/** The project's source, for a user who wants to check what the extension does. */
const sourceCodeAddress = "https://github.com/NickHarder/link-cleaner";

/** The privacy policy, as published with the source. */
const privacyPolicyAddress =
  "https://github.com/NickHarder/link-cleaner/blob/main/docs/store/privacy-policy.md";

/** A link that opens in a new tab and sends no referrer. */
function externalLink(text: string, address: string, testId: string): HTMLElement {
  const link = elementWithText("a", text, testId);
  link.setAttribute("href", address);
  link.setAttribute("target", "_blank");
  link.setAttribute("rel", "noreferrer");
  return link;
}

/** A form with one text field and a submit button, so Enter does what the button does. */
function fieldForm(
  fieldInput: HTMLInputElement,
  submitButton: HTMLElement,
  onSubmit: () => void,
): HTMLFormElement {
  const form = document.createElement("form");
  form.classList.add("add-row");
  submitButton.setAttribute("type", "submit");
  form.addEventListener("submit", (submitEvent) => {
    submitEvent.preventDefault();
    onSubmit();
  });
  form.append(fieldInput, submitButton);
  return form;
}

/** The tags the user added, each with a button to stop removing it, and a field to add one. */
function customNamesSection(
  customNames: readonly string[],
  popupActions: PopupActions,
): HTMLElement {
  const section = document.createElement("section");
  section.append(
    elementWithText("h2", translate("alsoRemoveEverywhere")),
    elementWithText("p", translate("customNamesHint")),
  );
  section.lastElementChild?.classList.add("muted");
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
  refusalLine.setAttribute("role", "status");
  const addForm = fieldForm(nameInput, addButton, () => {
    // UC-07: a refused name is said, never dropped silently.
    const refusal = popupActions.refusalOfCustomName(nameInput.value);
    if (refusal === undefined) {
      popupActions.addCustomName(nameInput.value);
      return;
    }
    refusalLine.textContent = refusal;
    refusalLine.dataset.testid = "custom-name-refused";
  });
  section.append(list, addForm, refusalLine);
  return section;
}

/** Whether this page is the settings page, opened in a tab, rather than the toolbar popup. */
const isSettingsPage = new URLSearchParams(location.search).get("page") === "settings";
document.body.classList.toggle("settings-page", isSettingsPage);
document.documentElement.lang = chrome.i18n.getUILanguage();

/**
 * On the settings page: export, import with a confirmation, and the links to the source, the
 * privacy policy and the issue forms. Import is offered in a tab, not the toolbar popup: a file
 * picker opened from a popup closes it, and the chosen file would be lost with it.
 */
function settingsFileSection(popupActions: PopupActions, popupNotice: PopupNotice): HTMLElement {
  const section = document.createElement("section");
  section.append(elementWithText("h2", translate("sectionBackup")));
  const exportButton = elementWithText("button", translate("exportSettings"), "export-settings");
  const exportStatus = elementWithText("p", "");
  exportStatus.setAttribute("role", "status");
  exportStatus.classList.add("muted");
  exportButton.addEventListener("click", () => {
    popupActions.exportSettings();
    exportStatus.textContent = translate("exportDone");
    exportStatus.dataset.testid = "export-done";
  });
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "application/json,.json";
  fileInput.classList.add("visually-hidden");
  fileInput.dataset.testid = "import-settings-file";
  fileInput.setAttribute("aria-label", translate("importSettingsFileLabel"));
  fileInput.addEventListener("change", () => {
    const chosenFile = fileInput.files?.[0];
    if (chosenFile !== undefined) {
      void chosenFile.text().then(popupActions.importSettingsFrom);
    }
  });
  const importLabel = elementWithText("label", translate("importSettingsLabel"));
  importLabel.classList.add("button");
  importLabel.append(fileInput);
  const importStatus = elementWithText("p", "", "import-status");
  importStatus.setAttribute("role", "status");
  if (popupNotice === "import-done") {
    importStatus.append(elementWithText("span", translate("importDone"), "import-done"));
  }
  const buttonRow = document.createElement("div");
  buttonRow.classList.add("button-row");
  buttonRow.append(exportButton, importLabel);
  const footer = document.createElement("footer");
  footer.append(
    externalLink(translate("sourceCode"), sourceCodeAddress, "source-code"),
    externalLink(translate("privacyPolicy"), privacyPolicyAddress, "privacy-policy"),
    externalLink(translate("reportProblem"), reportProblemAddress, "report-problem"),
  );
  section.append(buttonRow, exportStatus, importStatus, footer);
  return section;
}

/** The list of removed names, each with how many cleanings removed it and a button to keep it. */
function removedNamesList(popupView: PopupView, popupActions: PopupActions): HTMLElement {
  const list = document.createElement("ul");
  for (const removedName of popupView.removedNames) {
    const item = document.createElement("li");
    item.append(
      elementWithText("code", removedName.name, "removed-name"),
      elementWithText(
        "span",
        translate("removedCount", String(removedName.count)),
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
  return section;
}

/** What Test a link says for each way a link was rewritten before cleaning. */
const rewriteStepMessages = {
  redirect: "stepRedirect",
  amp: "stepAmp",
  amazon: "stepAmazon",
} as const;

/** "Test a link": paste one, see the clean link, what was removed, and how it was rewritten. */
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
  resultArea.setAttribute("role", "status");
  const testForm = fieldForm(linkInput, testButton, () => {
    const explanation = popupActions.explain(linkInput.value);
    if (!explanation.isLink) {
      resultArea.replaceChildren(
        elementWithText("p", translate("notAWebLink"), "test-link-refused"),
      );
      return;
    }
    const removedText =
      explanation.removedNames.length === 0
        ? translate("nothingRemoved")
        : translate("removedNames", explanation.removedNames.join(", "));
    const copyButton = elementWithText("button", translate("copyLink"), "test-link-copy");
    copyButton.classList.add("inline");
    copyButton.addEventListener("click", () => {
      void navigator.clipboard.writeText(explanation.cleanUrl).then(() => {
        copyButton.textContent = translate("copied");
      });
    });
    const resultRow = document.createElement("div");
    resultRow.classList.add("result-row");
    resultRow.append(elementWithText("code", explanation.cleanUrl, "test-link-result"), copyButton);
    const stepList = document.createElement("ul");
    stepList.classList.add("steps");
    for (const rewriteStep of explanation.rewriteSteps) {
      stepList.append(
        elementWithText("li", translate(rewriteStepMessages[rewriteStep]), "test-link-steps"),
      );
    }
    resultArea.replaceChildren(
      elementWithText("p", translate("testLinkCleanLabel")),
      resultRow,
      elementWithText("p", removedText, "test-link-removed"),
      stepList,
    );
  });
  section.append(testForm, resultArea);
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
    section.append(elementWithText("p", translate("noSitesOff"), "no-sites-off"));
    section.lastElementChild?.classList.add("muted");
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
    section.append(elementWithText("p", translate("noTagsKept"), "no-tags-kept"));
    section.lastElementChild?.classList.add("muted");
  }
  section.append(keptList);
  return section;
}

/** The pause switch, the running total and the count-on-the-icon choice, on the settings page. */
function preferencesSection(
  preferences: Preferences,
  lifetimeCount: number,
  popupActions: PopupActions,
): HTMLElement {
  const section = document.createElement("section");
  const totalLine = document.createElement("p");
  totalLine.append(
    elementWithText("strong", String(lifetimeCount), "lifetime-count"),
    elementWithText("span", ` ${translate("lifetimeCleaned")}`),
  );
  const countCheckbox = document.createElement("input");
  countCheckbox.type = "checkbox";
  countCheckbox.checked = preferences.showsCountOnButton;
  countCheckbox.dataset.testid = "count-on-button";
  countCheckbox.addEventListener("change", () =>
    popupActions.setCountOnButton(countCheckbox.checked),
  );
  const countLabel = document.createElement("label");
  countLabel.classList.add("checkbox");
  countLabel.append(countCheckbox, document.createTextNode(` ${translate("showCountOnButton")}`));
  section.append(
    elementWithText("h2", translate("sectionGeneral")),
    totalLine,
    pauseSwitchFor(preferences, popupActions),
    countLabel,
  );
  return section;
}

/** The button that pauses cleaning everywhere, or resumes it. */
function pauseSwitchFor(preferences: Preferences, popupActions: PopupActions): HTMLElement {
  const pauseSwitch = elementWithText(
    "button",
    preferences.isPaused ? translate("resumeCleaning") : translate("pauseEverywhere"),
    "pause-switch",
  );
  pauseSwitch.classList.add("secondary");
  pauseSwitch.addEventListener("click", popupActions.togglePause);
  return pauseSwitch;
}

/** Render the view: the popup's few controls for this tab, or the settings page. */
function renderPopup(
  popupView: PopupView,
  siteSettings: SiteSettings,
  preferences: Preferences,
  lifetimeCount: number,
  popupActions: PopupActions,
  popupNotice: PopupNotice,
): void {
  const root = document.getElementById("popup-root");
  if (root === null) {
    throw new ExtensionPageError("popup.html has no #popup-root; rebuild the extension.");
  }
  root.replaceChildren(
    elementWithText("h1", isSettingsPage ? translate("settingsTitle") : translate("popupTitle")),
  );
  if (preferences.isPaused) {
    root.append(elementWithText("p", translate("pausedNotice"), "paused-notice"));
    root.lastElementChild?.classList.add("notice");
  }
  if (!isSettingsPage) {
    const tabSection = document.createElement("section");
    root.append(tabSection);
    renderTabSection(tabSection, popupView, preferences, popupActions, popupNotice);
    const openSettingsLink = elementWithText(
      "button",
      translate("openSettingsPage"),
      "open-settings-page",
    );
    openSettingsLink.classList.add("link");
    openSettingsLink.addEventListener("click", () => {
      void chrome.tabs.create({ url: chrome.runtime.getURL("popup.html?page=settings") });
    });
    root.append(pauseSwitchFor(preferences, popupActions), openSettingsLink);
    return;
  }
  root.append(
    preferencesSection(preferences, lifetimeCount, popupActions),
    testLinkSection(popupActions),
    siteListsSection(siteSettings, popupActions),
    customNamesSection(siteSettings.customParameters, popupActions),
    settingsFileSection(popupActions, popupNotice),
  );
}

/** The note and button that reload the tab, after a change that applies from the next load. */
function reloadNotice(popupActions: PopupActions): HTMLElement {
  const notice = document.createElement("div");
  notice.classList.add("notice", "reload-notice");
  notice.setAttribute("role", "status");
  const reloadButton = elementWithText("button", translate("reloadPage"), "reload-page");
  reloadButton.classList.add("inline");
  reloadButton.addEventListener("click", popupActions.reloadTab);
  notice.append(elementWithText("span", translate("reloadToApply")), reloadButton);
  return notice;
}

/** Render what concerns this tab, with its controls wired to the settings. */
function renderTabSection(
  root: HTMLElement,
  popupView: PopupView,
  preferences: Preferences,
  popupActions: PopupActions,
  popupNotice: PopupNotice,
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
    grantButton.classList.add("primary");
    grantButton.addEventListener("click", popupActions.requestSiteAccess);
    root.append(
      elementWithText("p", translate("notAllowedOnSite", popupView.siteHost), "no-site-access"),
      grantButton,
    );
    if (popupNotice === "access-declined") {
      root.append(
        elementWithText("p", translate("accessNotGiven", popupView.siteHost), "access-declined"),
      );
    }
    return;
  }
  const offSitesText = popupView.sitesMakingThisOff.join(", ") || popupView.siteHost;
  if (popupView.kind === "site-off") {
    root.append(elementWithText("p", translate("offOnSites", offSitesText), "site-off"));
    root.lastElementChild?.classList.add("status", "status-off");
  } else if (!preferences.isPaused) {
    root.append(elementWithText("p", translate("statusOn", popupView.siteHost), "popup-status"));
    root.lastElementChild?.classList.add("status", "status-on");
  }
  const isCleaningHere = popupView.kind !== "site-off" && !preferences.isPaused;
  if (popupView.cleanedLinkCount === 0) {
    // "Links you open here are cleaned as you go" is only true while cleaning runs here.
    if (isCleaningHere) {
      root.append(elementWithText("p", translate("nothingCleaned"), "nothing-cleaned"));
      root.lastElementChild?.classList.add("muted");
    }
  } else {
    const countLine = document.createElement("p");
    countLine.append(
      elementWithText("span", String(popupView.cleanedLinkCount), "cleaned-link-count"),
      elementWithText("span", ` ${translate("cleanedOnThisTab")}`),
    );
    countLine.firstElementChild?.classList.add("count");
    root.append(countLine, removedNamesList(popupView, popupActions));
    if (popupView.removedNames.some((removedName) => removedName.isKeepableHere)) {
      root.append(elementWithText("p", translate("keepHint")));
      root.lastElementChild?.classList.add("muted", "hint");
    }
  }
  root.append(keptNamesList(popupView, popupActions));
  if (popupNotice === "reload") {
    root.append(reloadNotice(popupActions));
  }
  const switchLabel =
    popupView.kind === "site-off"
      ? translate("turnOnFor", offSitesText)
      : translate("turnOffFor", popupView.siteHost);
  const copyLabel = translate("menuCopyPageLink");
  const copyPageButton = elementWithText("button", copyLabel, "copy-page-link");
  copyPageButton.classList.add("primary");
  const copyFailure = elementWithText("p", "");
  copyFailure.setAttribute("role", "status");
  copyPageButton.addEventListener("click", () => {
    void popupActions.copyPageLink().then((didCopy) => {
      if (!didCopy) {
        copyFailure.textContent = translate("clipboardRefused");
        copyFailure.dataset.testid = "copy-page-link-failed";
        return;
      }
      copyFailure.textContent = "";
      copyPageButton.textContent = translate("copied");
      setTimeout(() => {
        copyPageButton.textContent = copyLabel;
      }, 2_000);
    });
  });
  const siteSwitch = elementWithText("button", switchLabel, "site-switch");
  siteSwitch.classList.add("secondary");
  siteSwitch.addEventListener("click", popupActions.toggleSite);
  root.append(copyPageButton, copyFailure, siteSwitch);
}

/**
 * Read everything the popup needs, render it, and re-render after a change, with the note the
 * change calls for.
 *
 * @param popupNotice - The note to show after this render.
 */
async function showPopup(popupNotice: PopupNotice = "none"): Promise<void> {
  const tab = await tabOfPopup();
  const tabUrl = tab?.url ?? "";
  const tabId = tab?.id ?? -1;
  const tabOrigin = URL.canParse(tabUrl) ? new URL(tabUrl).origin : "";
  const isWebOrigin = tabOrigin.startsWith("http://") || tabOrigin.startsWith("https://");
  const hasHostAccess = isWebOrigin
    ? await chrome.permissions.contains({ origins: [`${tabOrigin}/*`] })
    : false;
  const sessionItems = await chrome.storage.session.get(tallyStorageKey(tabId));
  const tally = parseTabTally(sessionItems[tallyStorageKey(tabId)]);
  const localItems = await chrome.storage.local.get(siteSettingsStorageKey);
  const siteSettings = parseSiteSettings(localItems[siteSettingsStorageKey]);
  const siteHost = isWebOrigin ? new URL(tabUrl).hostname : "";
  const popupView = buildPopupView({
    tabUrl,
    hasHostAccess,
    tally,
    isSiteOff: isSiteOff(siteSettings, siteHost),
    keptNames: siteSettings.keptParameters[siteHost] ?? [],
    sitesMakingThisOff: sitesMakingHostOff(siteSettings, siteHost),
  });
  const saveAndShow = (updatedSettings: SiteSettings, noticeAfter: PopupNotice = "none"): void => {
    void chrome.storage.local
      .set({ [siteSettingsStorageKey]: updatedSettings })
      .then(() => showPopup(noticeAfter));
  };
  // A site turned off or on, or a tag kept or dropped, applies from the page's next load.
  const saveAndOfferReload = (updatedSettings: SiteSettings): void =>
    saveAndShow(updatedSettings, "reload");
  const storedPreferences = await chrome.storage.local.get([
    preferencesStorageKey,
    lifetimeCleanedCountStorageKey,
  ]);
  const preferences = parsePreferences(storedPreferences[preferencesStorageKey]);
  const lifetimeCount = parseLifetimeCount(storedPreferences[lifetimeCleanedCountStorageKey]);
  const savePreferencesAndShow = (updatedPreferences: Preferences): void => {
    void chrome.storage.local
      .set({ [preferencesStorageKey]: updatedPreferences })
      .then(() => showPopup());
  };
  renderPopup(
    popupView,
    siteSettings,
    preferences,
    lifetimeCount,
    {
      turnSiteOn: (host) => saveAndShow(withSiteOn(siteSettings, host)),
      dropKeptNameOnSite: (host, parameterName) =>
        saveAndShow(withParameterDropped(siteSettings, host, parameterName)),
      explain: (pastedText) => explainLink(pastedText, trackingRuleData, siteSettings),
      togglePause: () =>
        savePreferencesAndShow({ ...preferences, isPaused: !preferences.isPaused }),
      setCountOnButton: (showsCountOnButton) =>
        savePreferencesAndShow({ ...preferences, showsCountOnButton }),
      toggleSite: () =>
        saveAndOfferReload(
          popupView.kind === "site-off"
            ? withSiteOn(siteSettings, siteHost)
            : withSiteOff(siteSettings, siteHost),
        ),
      keepName: (parameterName) =>
        saveAndOfferReload(withParameterKept(siteSettings, siteHost, parameterName)),
      dropKeptName: (parameterName) =>
        saveAndOfferReload(withParameterDropped(siteSettings, siteHost, parameterName)),
      addCustomName: (parameterName) =>
        saveAndShow(withCustomParameterAdded(siteSettings, parameterName)),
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
        saveAndShow(withCustomParameterRemoved(siteSettings, parameterName)),
      exportSettings: () => downloadSettingsFile(siteSettings),
      importSettingsFrom: (fileText) =>
        showImportChoice(fileText, (importedSettings) =>
          saveAndShow(importedSettings, "import-done"),
        ),
      reloadTab: () => {
        void chrome.tabs.reload(tabId).then(() => showPopup());
      },
      requestSiteAccess: () => {
        void chrome.permissions
          .request({ origins: [`*://${siteHost}/*`] })
          .then((isGranted) => showPopup(isGranted ? "none" : "access-declined"));
      },
    },
    popupNotice,
  );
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
function showImportChoice(
  fileText: string,
  saveAndShow: (updatedSettings: SiteSettings) => void,
): void {
  const importStatus = document.querySelector('[data-testid="import-status"]');
  if (importStatus === null) {
    throw new ExtensionPageError("popup.html lost its import status line; rebuild the extension.");
  }
  const fileResult = parseSettingsFile(fileText);
  if (!fileResult.isValid) {
    importStatus.replaceChildren(elementWithText("span", fileResult.reason, "import-refused"));
    return;
  }
  const applyButton = elementWithText("button", translate("replaceSettings"), "apply-import");
  applyButton.addEventListener("click", () => saveAndShow(fileResult.settings));
  importStatus.replaceChildren(
    elementWithText(
      "span",
      translate("fileHolds", summaryOfSettings(fileResult.settings)),
      "import-summary",
    ),
    applyButton,
  );
}

void showPopup();
