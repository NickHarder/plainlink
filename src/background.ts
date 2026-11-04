/**
 * The background service worker. It keeps the dynamic ruleset equal to what the bundled rule data
 * and the user's settings and preferences describe (ARCHITECTURE.md, AD-01; none while paused),
 * records each cleaning the browser does in the tab's tally and the running total (AD-05), shows
 * the tab's count on the toolbar button when asked, and serves the "Copy clean link" menu item
 * (AD-06). It makes no network request of its own.
 */
import { copyToClipboard } from "./clipboard.ts";
import { cleanLinksInText } from "./core/clean-text.ts";
import { cleanForSite } from "./core/clean-url.ts";
import { buildDynamicRules } from "./core/dnr-rules.ts";
import {
  lifetimeCleanedCountStorageKey,
  type Preferences,
  parseLifetimeCount,
  parsePreferences,
  preferencesStorageKey,
} from "./core/preferences.ts";
import { rewriteLink } from "./core/rewrite.ts";
import { parseSiteSettings, type SiteSettings, siteSettingsStorageKey } from "./core/settings.ts";
import { parseTabTally, recordRedirect, tallyStorageKey } from "./core/tally.ts";
import { ClipboardRefusedError } from "./errors.ts";
import { translate } from "./i18n/messages.ts";
import { trackingRuleData } from "./rules/data.ts";

/** The menu item's id. */
const copyCleanLinkMenuId = "copy-clean-link";

/** The offscreen document that holds the clipboard write. */
const offscreenDocumentPath = "offscreen.html";

/** The user's settings, read and validated from `storage.local`. */
async function readSiteSettings(): Promise<SiteSettings> {
  const storedItems = await chrome.storage.local.get(siteSettingsStorageKey);
  return parseSiteSettings(storedItems[siteSettingsStorageKey]);
}

/** The user's preferences, read and validated from `storage.local`. */
async function readPreferences(): Promise<Preferences> {
  const storedItems = await chrome.storage.local.get(preferencesStorageKey);
  return parsePreferences(storedItems[preferencesStorageKey]);
}

/** Replace every dynamic rule with the ones the bundled data and the stored settings describe. */
async function writeDynamicRules(): Promise<void> {
  const siteSettings = await readSiteSettings();
  const preferences = await readPreferences();
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const existingRuleIds = existingRules.map((existingRule) => existingRule.id);
  const dynamicRules = buildDynamicRules(trackingRuleData, siteSettings, preferences);
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existingRuleIds,
    addRules: dynamicRules,
  });
}

/** Tally writes run one after another, so two redirects on one tab never overwrite each other. */
let pendingTallyWrite: Promise<void> = Promise.resolve();

/** Add one observed redirect to its tab's tally, if the core agrees it was a cleaning. */
async function recordRedirectForTab(
  tabId: number,
  url: string,
  redirectUrl: string,
): Promise<void> {
  const storageKey = tallyStorageKey(tabId);
  const storedItems = await chrome.storage.session.get(storageKey);
  const tabTally = parseTabTally(storedItems[storageKey]);
  const siteSettings = await readSiteSettings();
  const updatedTally = recordRedirect(
    tabTally,
    { url, redirectUrl },
    trackingRuleData,
    Date.now(),
    siteSettings,
  );
  if (updatedTally !== tabTally) {
    await chrome.storage.session.set({ [storageKey]: updatedTally });
    const storedTotal = await chrome.storage.local.get(lifetimeCleanedCountStorageKey);
    const lifetimeCount = parseLifetimeCount(storedTotal[lifetimeCleanedCountStorageKey]);
    await chrome.storage.local.set({ [lifetimeCleanedCountStorageKey]: lifetimeCount + 1 });
    await refreshCountBadge(tabId);
  }
}

/**
 * Show this tab's count on the toolbar button when the user turned that on, and nothing
 * otherwise. The ✓ and ! of a copy hand the button back to this after two seconds.
 *
 * @param tabId - The tab whose button to set.
 */
async function refreshCountBadge(tabId: number): Promise<void> {
  // A copy's ✓ or ! holds the button for its two seconds, put back if a navigation reset it;
  // the count comes back after.
  const heldBadge = copyBadgeHeldByTab.get(tabId);
  if (heldBadge !== undefined && heldBadge.untilMilliseconds > Date.now()) {
    await chrome.action.setBadgeText({ tabId, text: heldBadge.text });
    return;
  }
  const preferences = await readPreferences();
  const storageKey = tallyStorageKey(tabId);
  const storedItems = await chrome.storage.session.get(storageKey);
  const cleanedLinkCount = parseTabTally(storedItems[storageKey]).cleanedLinkCount;
  const badgeText =
    preferences.showsCountOnButton && cleanedLinkCount > 0 ? String(cleanedLinkCount) : "";
  await chrome.action.setBadgeText({ tabId, text: badgeText }).catch((badgeError: unknown) => {
    // The tab may have closed since its last cleaning; nothing else can fail here.
    console.warn(`Link Cleaner: no button to update for tab ${tabId}`, badgeError);
  });
}

/** A copy's mark on a tab's button, and until when, in milliseconds since the epoch, it holds. */
interface HeldBadge {
  readonly text: string;
  readonly untilMilliseconds: number;
}

/** The copy marks holding each tab's button. */
const copyBadgeHeldByTab = new Map<number, HeldBadge>();

/** Refresh the button of every tab that has a tally, after the preferences changed. */
async function refreshEveryCountBadge(): Promise<void> {
  const sessionItems = await chrome.storage.session.get(null);
  const tabIds = Object.keys(sessionItems)
    .filter((storageKey) => storageKey.startsWith("tally:"))
    .map((storageKey) => Number(storageKey.slice("tally:".length)))
    .filter((tabId) => Number.isInteger(tabId) && tabId >= 0);
  for (const tabId of tabIds) {
    await refreshCountBadge(tabId);
  }
}

/**
 * Copy text where this browser allows it: through the offscreen document in Chrome, or right here
 * in Firefox's event page, which has a document of its own and no offscreen API.
 */
async function copyThroughTheBrowser(text: string): Promise<boolean> {
  if (typeof chrome.offscreen === "undefined") {
    return copyToClipboard(text);
  }
  await ensureOffscreenDocument();
  const copyResult: unknown = await chrome.runtime.sendMessage({ type: "copy-to-clipboard", text });
  return copyResult === true;
}

/** Open the offscreen document unless it is already open. */
async function ensureOffscreenDocument(): Promise<void> {
  const openDocuments = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
  });
  if (openDocuments.length > 0) {
    return;
  }
  await chrome.offscreen.createDocument({
    url: offscreenDocumentPath,
    reasons: [chrome.offscreen.Reason.CLIPBOARD],
    justification: "Copy the clean link the user asked for to the clipboard.",
  });
}

/**
 * Unwrap and clean a link, and put it on the clipboard. It ignores a site's off switch, copying
 * being an explicit action, and keeps the names the user kept on the link's site. This is the
 * handler the menu item calls; the e2e specs call it the same way, through
 * `globalThis.copyCleanLinkForMenu`, since a test cannot click the browser's own menu.
 *
 * @param linkUrl - The link the user right-clicked.
 */
async function copyCleanLink(linkUrl: string): Promise<void> {
  const siteSettings = await readSiteSettings();
  const cleanLink =
    rewriteLink(linkUrl, trackingRuleData, siteSettings, { honourSitesOff: false }) ??
    cleanForSite(linkUrl, trackingRuleData, siteSettings).url;
  const didCopy = await copyThroughTheBrowser(cleanLink);
  if (!didCopy) {
    throw new ClipboardRefusedError(
      "The clipboard refused the clean link; reload the extension and try again.",
    );
  }
}

(globalThis as { copyCleanLinkForMenu?: (linkUrl: string) => Promise<void> }).copyCleanLinkForMenu =
  copyCleanLink;

/** The menu item that copies a selection with every link in it cleaned. */
const copyCleanLinksInSelectionMenuId = "copy-clean-links-in-selection";

/**
 * Put selected text on the clipboard with every link in it cleaned. The selection's menu item
 * calls it; the e2e specs call it through `globalThis.copyCleanLinksInTextForMenu`.
 *
 * @param selectedText - The text the user selected.
 */
async function copyCleanLinksInText(selectedText: string): Promise<void> {
  const siteSettings = await readSiteSettings();
  const cleanedText = cleanLinksInText(selectedText, trackingRuleData, siteSettings).text;
  const didCopy = await copyThroughTheBrowser(cleanedText);
  if (!didCopy) {
    throw new ClipboardRefusedError("The clipboard refused the cleaned text; try again.");
  }
}

(
  globalThis as { copyCleanLinksInTextForMenu?: (selectedText: string) => Promise<void> }
).copyCleanLinksInTextForMenu = copyCleanLinksInText;

/**
 * Copy a selection with clean links, reading it from the page's own frame so its line breaks
 * survive; the menu's copy of the selection, which has them turned into spaces, is the fallback
 * where the page cannot answer (DV-19). The menu item calls it; the e2e specs call it through
 * `globalThis.copySelectionWithCleanLinksForMenu`.
 *
 * @param tabId - The tab the selection is in.
 * @param frameId - The frame the selection is in.
 * @param menuSelectionText - The selection as the menu reports it.
 */
async function copySelectionWithCleanLinks(
  tabId: number,
  frameId: number,
  menuSelectionText: string,
): Promise<void> {
  const pageSelectionText: unknown = await chrome.tabs
    .sendMessage(tabId, { type: "read-selection" }, { frameId })
    .catch((messageError: unknown) => {
      console.warn("Link Cleaner: the page did not hand over its selection", messageError);
      return undefined;
    });
  const selectedText =
    typeof pageSelectionText === "string" && pageSelectionText.trim() !== ""
      ? pageSelectionText
      : menuSelectionText;
  await copyCleanLinksInText(selectedText);
}

(
  globalThis as {
    copySelectionWithCleanLinksForMenu?: (
      tabId: number,
      frameId: number,
      menuSelectionText: string,
    ) => Promise<void>;
  }
).copySelectionWithCleanLinksForMenu = copySelectionWithCleanLinks;

/** The menu item that copies the clean link of the page itself, and the shortcut's command. */
const copyCleanPageLinkMenuId = "copy-clean-page-link";

/** How long the check on the toolbar button stays after a copy, in milliseconds. */
const copiedBadgeMilliseconds = 2_000;

/**
 * Copy the clean link of the page a tab shows, and confirm with a check on the toolbar button
 * for two seconds, or "!" when the page is not a web page or the copy failed (UC-10). The shortcut and the page's menu item call it; the e2e specs call it
 * through `globalThis.copyCleanPageLinkForShortcut`, since a test cannot press a browser shortcut.
 *
 * @param tabId - The tab whose page to copy.
 */
async function copyCleanPageLink(tabId: number): Promise<void> {
  const tab = await chrome.tabs.get(tabId);
  const pageUrl = tab.url ?? "";
  const isWebPage = pageUrl.startsWith("http://") || pageUrl.startsWith("https://");
  // UC-10: a shortcut that does nothing is worse than an error, so a refusal shows "!" and the
  // clipboard is left as it was.
  const didCopy = isWebPage
    ? await copyCleanLink(pageUrl).then(
        () => true,
        (copyError: unknown) => {
          console.error("Link Cleaner: copying the page's clean link failed", copyError);
          return false;
        },
      )
    : false;
  const copyMark = didCopy ? "✓" : "!";
  copyBadgeHeldByTab.set(tabId, {
    text: copyMark,
    untilMilliseconds: Date.now() + copiedBadgeMilliseconds,
  });
  await chrome.action.setBadgeText({ tabId, text: copyMark });
  setTimeout(() => {
    copyBadgeHeldByTab.delete(tabId);
    void refreshCountBadge(tabId);
  }, copiedBadgeMilliseconds);
}

(
  globalThis as { copyCleanPageLinkForShortcut?: (tabId: number) => Promise<void> }
).copyCleanPageLinkForShortcut = copyCleanPageLink;

/**
 * Whether this browser has context menus: Firefox for Android has none, and the extension then
 * offers the popup and the cleaning alone (UC-12).
 */
const hasContextMenus = typeof chrome.contextMenus !== "undefined";

/**
 * Rule rewrites run one after another: two settings changes close together would otherwise both
 * read the old rule ids, and the second update would be refused for a duplicate id, leaving the
 * rules behind the settings (AD-09).
 */
let pendingRuleWrite: Promise<void> = Promise.resolve();

/** Queue a rewrite of the dynamic rules, and log one that fails rather than lose it silently. */
function queueRuleWrite(): void {
  pendingRuleWrite = pendingRuleWrite.then(writeDynamicRules).catch((ruleError: unknown) => {
    console.error("Link Cleaner: rewriting the rules failed", ruleError);
  });
}

chrome.runtime.onInstalled.addListener((installDetails) => {
  queueRuleWrite();
  // Once, on a first install: what it does, why it asks for every site, the shortcut.
  if (installDetails.reason === "install") {
    void chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
  }
  if (hasContextMenus) {
    chrome.contextMenus.create({
      id: copyCleanLinkMenuId,
      title: translate("menuCopyCleanLink"),
      contexts: ["link"],
      targetUrlPatterns: ["http://*/*", "https://*/*"],
    });
    chrome.contextMenus.create({
      id: copyCleanLinksInSelectionMenuId,
      title: translate("menuCopyWithCleanLinks"),
      contexts: ["selection"],
    });
    chrome.contextMenus.create({
      id: copyCleanPageLinkMenuId,
      title: translate("menuCopyPageLink"),
      contexts: ["page"],
      documentUrlPatterns: ["http://*/*", "https://*/*"],
    });
  }
});

chrome.runtime.onStartup.addListener(() => {
  queueRuleWrite();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && siteSettingsStorageKey in changes) {
    queueRuleWrite();
  }
  if (areaName === "local" && preferencesStorageKey in changes) {
    queueRuleWrite();
    void refreshEveryCountBadge();
  }
});

if (hasContextMenus) {
  chrome.contextMenus.onClicked.addListener((clickData, clickedTab) => {
    if (clickData.menuItemId === copyCleanLinkMenuId && clickData.linkUrl !== undefined) {
      void copyCleanLink(clickData.linkUrl);
    }
    if (
      clickData.menuItemId === copyCleanLinksInSelectionMenuId &&
      clickData.selectionText !== undefined &&
      clickedTab?.id !== undefined
    ) {
      void copySelectionWithCleanLinks(
        clickedTab.id,
        clickData.frameId ?? 0,
        clickData.selectionText,
      );
    }
    if (clickData.menuItemId === copyCleanPageLinkMenuId && clickedTab?.id !== undefined) {
      void copyCleanPageLink(clickedTab.id);
    }
  });
}

// Firefox for Android has no keyboard shortcuts (UC-12).
if (typeof chrome.commands !== "undefined") {
  chrome.commands.onCommand.addListener((commandName, commandTab) => {
    if (commandName === copyCleanPageLinkMenuId && commandTab?.id !== undefined) {
      void copyCleanPageLink(commandTab.id);
    }
  });
}

chrome.webRequest.onBeforeRedirect.addListener(
  (redirectDetails) => {
    if (redirectDetails.tabId < 0) {
      return;
    }
    pendingTallyWrite = pendingTallyWrite
      .then(() =>
        recordRedirectForTab(
          redirectDetails.tabId,
          redirectDetails.url,
          redirectDetails.redirectUrl,
        ),
      )
      .catch((tallyError: unknown) => {
        console.error("Link Cleaner: a tally write failed", tallyError);
      });
  },
  { urls: ["<all_urls>"], types: ["main_frame", "sub_frame"] },
);

// The browser resets a tab's button text when a navigation commits, which can land after the
// count was set from the redirect; setting it again once the page has loaded keeps it.
chrome.tabs.onUpdated.addListener((updatedTabId, changeInfo) => {
  if (changeInfo.status === "complete") {
    void refreshCountBadge(updatedTabId);
  }
});

chrome.tabs.onRemoved.addListener((closedTabId) => {
  void chrome.storage.session.remove(tallyStorageKey(closedTabId));
});
