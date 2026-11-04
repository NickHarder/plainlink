/**
 * The popup: shows how many links were cleaned on this tab and what was removed, or why nothing
 * can be, and turns the site off or on. It reads the tab's tally from `storage.session` and writes
 * the settings to `storage.local` (a site off, a name kept on it, the user's own names); the
 * background rewrites the rules from them. It also exports and imports the settings as a file, and
 * links to the project's issue forms. `?tab=<id>` opens
 * it for a given tab, as the e2e specs do; otherwise it is for the active tab.
 */

import { cleanForSite } from "../core/clean-url.ts";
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

/** Make an element with text and an optional test id. */
function elementWithText(tagName: string, text: string, testId?: string): HTMLElement {
  const element = document.createElement(tagName);
  element.textContent = text;
  if (testId !== undefined) {
    element.dataset.testid = testId;
  }
  return element;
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
  readonly setCountOnButton: (showsCountOnButton: boolean) => void;
  readonly importSettingsFrom: (fileText: string) => void;
}

/** Where users report a link not cleaned or a site that broke (docs/guides/maintenance.md). */
const reportProblemAddress = "https://github.com/NickHarder/link-cleaner/issues/new/choose";

/** The parameters the user added, each with a button to stop removing it, and a field to add one. */
function customNamesSection(
  customNames: readonly string[],
  popupActions: PopupActions,
): HTMLElement {
  const section = document.createElement("section");
  section.append(elementWithText("p", "Also remove everywhere:"));
  const list = document.createElement("ul");
  for (const customName of customNames) {
    const item = document.createElement("li");
    const removeButton = elementWithText("button", "Remove", "remove-custom-name");
    removeButton.classList.add("inline");
    removeButton.setAttribute("aria-label", `Stop removing ${customName}`);
    removeButton.addEventListener("click", () => popupActions.removeCustomName(customName));
    item.append(elementWithText("code", customName, "custom-name"), removeButton);
    list.append(item);
  }
  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.placeholder = "parameter name";
  nameInput.setAttribute("aria-label", "A parameter name to remove everywhere");
  nameInput.dataset.testid = "custom-name-input";
  const addButton = elementWithText("button", "Add", "add-custom-name");
  addButton.classList.add("inline");
  const refusalLine = elementWithText("p", "");
  refusalLine.classList.add("muted");
  addButton.addEventListener("click", () => {
    // UC-07: a refused name is said, never dropped silently.
    const refusal = popupActions.refusalOfCustomName(nameInput.value);
    if (refusal === undefined) {
      popupActions.addCustomName(nameInput.value);
      return;
    }
    refusalLine.textContent = refusal;
    refusalLine.dataset.testid = "custom-name-refused";
  });
  const addRow = document.createElement("div");
  addRow.classList.add("add-row");
  addRow.append(nameInput, addButton);
  section.append(list, addRow, refusalLine);
  return section;
}

/** Whether this page is the settings page, opened in a tab, rather than the toolbar popup. */
const isSettingsPage = new URLSearchParams(location.search).get("page") === "settings";

/**
 * Export, import with a confirmation, and the link to report a problem. Import is offered on the
 * settings page, in a tab: a file picker opened from Firefox's toolbar popup closes the popup, and
 * the chosen file would be lost with it.
 */
function settingsFileSection(popupActions: PopupActions): HTMLElement {
  const section = document.createElement("section");
  const exportButton = elementWithText("button", "Export settings", "export-settings");
  exportButton.addEventListener("click", popupActions.exportSettings);
  const reportLink = elementWithText("a", "Report a problem", "report-problem");
  reportLink.setAttribute("href", reportProblemAddress);
  reportLink.setAttribute("target", "_blank");
  reportLink.setAttribute("rel", "noreferrer");
  if (!isSettingsPage) {
    const openSettingsButton = elementWithText("button", "Import settings…", "open-settings-page");
    openSettingsButton.addEventListener("click", () => {
      void chrome.tabs.create({ url: chrome.runtime.getURL("popup.html?page=settings") });
    });
    section.append(exportButton, openSettingsButton, reportLink);
    return section;
  }
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "application/json,.json";
  fileInput.dataset.testid = "import-settings-file";
  fileInput.setAttribute("aria-label", "Import settings from a file");
  fileInput.addEventListener("change", () => {
    const chosenFile = fileInput.files?.[0];
    if (chosenFile !== undefined) {
      void chosenFile.text().then(popupActions.importSettingsFrom);
    }
  });
  const importLabel = elementWithText("label", "Import settings: ");
  importLabel.append(fileInput);
  section.append(exportButton, importLabel, elementWithText("p", "", "import-status"), reportLink);
  return section;
}

/** The list of removed names, each with how many cleanings removed it and a button to keep it. */
function removedNamesList(popupView: PopupView, popupActions: PopupActions): HTMLElement {
  const list = document.createElement("ul");
  for (const removedName of popupView.removedNames) {
    const item = document.createElement("li");
    item.append(
      elementWithText("code", removedName.name, "removed-name"),
      elementWithText("span", `×${removedName.count}`, "removed-name-count"),
    );
    if (removedName.isKeepableHere && !popupView.keptNames.includes(removedName.name)) {
      const keepButton = elementWithText("button", "Keep here", "keep-name");
      keepButton.classList.add("inline");
      keepButton.setAttribute("aria-label", `Keep ${removedName.name} on ${popupView.siteHost}`);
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
  section.append(elementWithText("p", `Kept on ${popupView.siteHost}:`));
  const list = document.createElement("ul");
  for (const keptName of popupView.keptNames) {
    const item = document.createElement("li");
    const dropButton = elementWithText("button", "Remove again", "drop-kept-name");
    dropButton.classList.add("inline");
    dropButton.setAttribute("aria-label", `Stop keeping ${keptName} on ${popupView.siteHost}`);
    dropButton.addEventListener("click", () => popupActions.dropKeptName(keptName));
    item.append(elementWithText("code", keptName, "kept-name"), dropButton);
    list.append(item);
  }
  section.append(list);
  return section;
}

/** The pause switch, the running total and the count-on-button choice. */
function preferencesSection(
  preferences: Preferences,
  lifetimeCount: number,
  popupActions: PopupActions,
): HTMLElement {
  const section = document.createElement("section");
  const totalLine = document.createElement("p");
  totalLine.append(
    elementWithText("strong", String(lifetimeCount), "lifetime-count"),
    elementWithText("span", " links cleaned since you installed Link Cleaner"),
  );
  const pauseSwitch = elementWithText(
    "button",
    preferences.isPaused ? "Resume cleaning" : "Pause everywhere",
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
  countLabel.append(countCheckbox, document.createTextNode(" Show this tab's count on the button"));
  section.append(totalLine, pauseSwitch, countLabel);
  return section;
}

/** Render the view: this tab's part, then the settings that hold everywhere. */
function renderPopup(
  popupView: PopupView,
  customNames: readonly string[],
  preferences: Preferences,
  lifetimeCount: number,
  popupActions: PopupActions,
): void {
  const root = document.getElementById("popup-root");
  if (root === null) {
    throw new ExtensionPageError("popup.html has no #popup-root; rebuild the extension.");
  }
  root.replaceChildren(
    elementWithText("h1", isSettingsPage ? "Link Cleaner settings" : "Link Cleaner"),
  );
  if (preferences.isPaused) {
    root.append(
      elementWithText("p", "Paused: Link Cleaner is not cleaning anything.", "paused-notice"),
    );
  }
  if (!isSettingsPage) {
    const tabSection = document.createElement("section");
    root.append(tabSection);
    renderTabSection(tabSection, popupView, popupActions);
    root.append(document.createElement("hr"));
  }
  root.append(
    preferencesSection(preferences, lifetimeCount, popupActions),
    customNamesSection(customNames, popupActions),
    settingsFileSection(popupActions),
  );
}

/** Render what concerns this tab, with its controls wired to the settings. */
function renderTabSection(
  root: HTMLElement,
  popupView: PopupView,
  popupActions: PopupActions,
): void {
  if (popupView.kind === "not-a-web-page") {
    root.append(elementWithText("p", "Link Cleaner works on web pages only.", "not-a-web-page"));
    return;
  }
  if (popupView.kind === "no-site-access") {
    const grantButton = elementWithText("button", `Allow on ${popupView.siteHost}`, "grant-access");
    grantButton.addEventListener("click", () => {
      void chrome.permissions.request({ origins: [`*://${popupView.siteHost}/*`] });
    });
    root.append(
      elementWithText(
        "p",
        `Link Cleaner is not allowed on ${popupView.siteHost}, so links here are not cleaned.`,
        "no-site-access",
      ),
      grantButton,
    );
    return;
  }
  const countLine = document.createElement("p");
  countLine.append(
    elementWithText("span", String(popupView.cleanedLinkCount), "cleaned-link-count"),
    elementWithText("span", " links cleaned on this tab so far"),
  );
  countLine.firstElementChild?.classList.add("count");
  root.append(
    countLine,
    removedNamesList(popupView, popupActions),
    keptNamesList(popupView, popupActions),
  );
  const offSitesText = popupView.sitesMakingThisOff.join(", ") || popupView.siteHost;
  if (popupView.kind === "site-off") {
    root.append(elementWithText("p", `Off on ${offSitesText}.`, "site-off"));
  }
  const switchLabel =
    popupView.kind === "site-off"
      ? `Turn on for ${offSitesText}`
      : `Turn off for ${popupView.siteHost}`;
  const copyPageButton = elementWithText(
    "button",
    "Copy clean link of this page",
    "copy-page-link",
  );
  copyPageButton.addEventListener("click", () => {
    void popupActions.copyPageLink().then((didCopy) => {
      copyPageButton.replaceWith(
        didCopy
          ? elementWithText("p", "Copied.", "copy-page-link-done")
          : elementWithText("p", "The clipboard refused the link.", "copy-page-link-failed"),
      );
    });
  });
  root.append(copyPageButton);
  const siteSwitch = elementWithText("button", switchLabel, "site-switch");
  siteSwitch.addEventListener("click", popupActions.toggleSite);
  root.append(siteSwitch);
}

/** Read everything the popup needs, render it, and re-render after a switch. */
async function showPopup(): Promise<void> {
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
  const saveAndShow = (updatedSettings: SiteSettings): void => {
    void chrome.storage.local.set({ [siteSettingsStorageKey]: updatedSettings }).then(showPopup);
  };
  const storedPreferences = await chrome.storage.local.get([
    preferencesStorageKey,
    lifetimeCleanedCountStorageKey,
  ]);
  const preferences = parsePreferences(storedPreferences[preferencesStorageKey]);
  const lifetimeCount = parseLifetimeCount(storedPreferences[lifetimeCleanedCountStorageKey]);
  const savePreferencesAndShow = (updatedPreferences: Preferences): void => {
    void chrome.storage.local.set({ [preferencesStorageKey]: updatedPreferences }).then(showPopup);
  };
  renderPopup(popupView, siteSettings.customParameters, preferences, lifetimeCount, {
    togglePause: () => savePreferencesAndShow({ ...preferences, isPaused: !preferences.isPaused }),
    setCountOnButton: (showsCountOnButton) =>
      savePreferencesAndShow({ ...preferences, showsCountOnButton }),
    toggleSite: () =>
      saveAndShow(
        popupView.kind === "site-off"
          ? withSiteOn(siteSettings, siteHost)
          : withSiteOff(siteSettings, siteHost),
      ),
    keepName: (parameterName) =>
      saveAndShow(withParameterKept(siteSettings, siteHost, parameterName)),
    dropKeptName: (parameterName) =>
      saveAndShow(withParameterDropped(siteSettings, siteHost, parameterName)),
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
          console.error("Link Cleaner: the clipboard refused the page's link", clipboardError);
          return false;
        },
      );
    },
    removeCustomName: (parameterName) =>
      saveAndShow(withCustomParameterRemoved(siteSettings, parameterName)),
    exportSettings: () => downloadSettingsFile(siteSettings),
    importSettingsFrom: (fileText) => showImportChoice(fileText, saveAndShow),
  });
}

/** Save the settings as a file through the browser's own download, with no permission needed. */
function downloadSettingsFile(siteSettings: SiteSettings): void {
  const fileBlob = new Blob([serializeSettingsFile(siteSettings)], { type: "application/json" });
  const blobAddress = URL.createObjectURL(fileBlob);
  const downloadLink = document.createElement("a");
  downloadLink.href = blobAddress;
  downloadLink.download = "link-cleaner-settings.json";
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
  const applyButton = elementWithText("button", "Replace my settings with these", "apply-import");
  applyButton.addEventListener("click", () => saveAndShow(fileResult.settings));
  importStatus.replaceChildren(
    elementWithText(
      "span",
      `This file holds ${summaryOfSettings(fileResult.settings)}.`,
      "import-summary",
    ),
    applyButton,
  );
}

void showPopup();
