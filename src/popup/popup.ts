/**
 * The popup: shows how many links were cleaned on this tab and what was removed, or why nothing
 * can be, and turns the site off or on. It reads the tab's tally from `storage.session` and writes
 * the settings to `storage.local` (a site off, a name kept on it); the background rewrites the
 * rules from them. `?tab=<id>` opens
 * it for a given tab, as the e2e specs do; otherwise it is for the active tab.
 */
import { buildPopupView, type PopupView } from "../core/popup-view.ts";
import {
  isSiteOff,
  parseSiteSettings,
  type SiteSettings,
  siteSettingsStorageKey,
  sitesMakingHostOff,
  withParameterDropped,
  withParameterKept,
  withSiteOff,
  withSiteOn,
} from "../core/settings.ts";
import { parseTabTally, tallyStorageKey } from "../core/tally.ts";
import { ExtensionPageError } from "../errors.ts";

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

/** Render the view, with its controls wired to the settings. */
function renderPopup(popupView: PopupView, popupActions: PopupActions): void {
  const root = document.getElementById("popup-root");
  if (root === null) {
    throw new ExtensionPageError("popup.html has no #popup-root; rebuild the extension.");
  }
  root.replaceChildren(elementWithText("h1", "Link Cleaner"));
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
  renderPopup(popupView, {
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
  });
}

void showPopup();
