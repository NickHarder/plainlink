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
  isInsisting,
  isLetThrough,
  letThroughUpdate,
  type RepeatedCleaning,
  ruleIdsOfTab,
  withCleaningNoted,
} from "./core/insistence.ts";
import {
  companyOfTrimmedReport,
  parseTrimmedFor,
  reportResourceTypes,
  trimmedForStorageKey,
} from "./core/page-address.ts";
import {
  lifetimeCleanedCountStorageKey,
  type Preferences,
  parseLifetimeCount,
  parsePreferences,
  preferencesStorageKey,
} from "./core/preferences.ts";
import { rewriteLink } from "./core/rewrite.ts";
import {
  isSiteOff,
  parseSiteSettings,
  type SiteSettings,
  siteSettingsStorageKey,
} from "./core/settings.ts";
import {
  parseTabTally,
  recordRedirect,
  tallyStorageKey,
  tallyStorageKeyPrefix,
  withoutNewestCleanings,
} from "./core/tally.ts";
import { ClipboardRefusedError } from "./errors.ts";
import { translate } from "./i18n/messages.ts";
import { addressCollectors } from "./rules/address-collectors.ts";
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

/**
 * Leave out any rule whose pattern this browser refuses, as too large for its memory limit: it
 * would refuse every other rule with it, and nothing would be cleaned.
 */
async function withoutRefusedPatterns(
  dynamicRules: readonly chrome.declarativeNetRequest.Rule[],
): Promise<chrome.declarativeNetRequest.Rule[]> {
  const checkedRules = await Promise.all(
    dynamicRules.map(async (dynamicRule) => {
      const { regexFilter } = dynamicRule.condition;
      if (regexFilter === undefined) {
        return dynamicRule;
      }
      const { isSupported, reason } = await chrome.declarativeNetRequest.isRegexSupported({
        regex: regexFilter,
        requireCapturing: dynamicRule.action.redirect?.regexSubstitution !== undefined,
      });
      if (!isSupported) {
        console.error(`Plainlink: rule ${dynamicRule.id} was refused: ${reason}`);
      }
      return isSupported ? dynamicRule : undefined;
    }),
  );
  return checkedRules.filter((checkedRule) => checkedRule !== undefined);
}

/** Replace every dynamic rule with the ones the bundled data and the stored settings describe. */
async function writeDynamicRules(): Promise<void> {
  const siteSettings = await readSiteSettings();
  const preferences = await readPreferences();
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const existingRuleIds = existingRules.map((existingRule) => existingRule.id);
  const dynamicRules = await withoutRefusedPatterns(
    buildDynamicRules(trackingRuleData, siteSettings, preferences),
  );
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existingRuleIds,
    addRules: dynamicRules,
  });
}

/** Tally writes run one after another, so two redirects on one tab never overwrite each other. */
let pendingTallyWrite: Promise<void> = Promise.resolve();

/**
 * Add one observed redirect to its tab's tally, if the core agrees it was a cleaning.
 *
 * @returns Whether it was.
 */
async function recordRedirectForTab(
  tabId: number,
  url: string,
  redirectUrl: string,
): Promise<boolean> {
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
  if (updatedTally === tabTally) {
    return false;
  }
  // A site let through in this tab is not cleaned; redirects from just before may still arrive.
  const sessionRules = await chrome.declarativeNetRequest.getSessionRules();
  if (isLetThrough(sessionRules, tabId, new URL(url).hostname)) {
    return false;
  }
  await chrome.storage.session.set({ [storageKey]: updatedTally });
  const storedTotal = await chrome.storage.local.get(lifetimeCleanedCountStorageKey);
  const lifetimeCount = parseLifetimeCount(storedTotal[lifetimeCleanedCountStorageKey]);
  await chrome.storage.local.set({ [lifetimeCleanedCountStorageKey]: lifetimeCount + 1 });
  await refreshCountBadge(tabId);
  return true;
}

/** The last cleaning counted after a server's redirect, in case the browser reports it as well. */
let countedAfterRedirect = "";

/**
 * Count the cleaning of an address a server redirected to. The browser removes its trackers before
 * asking for it, as from any address, but reports only the server's redirect: that is how nearly
 * every link in a newsletter or an ad arrives. What it removed is what the core would, on a site
 * Plainlink may run on that is not turned off, nor framed in one that is.
 */
async function recordCleaningAfterRedirect(
  redirectDetails: chrome.webRequest.OnBeforeRedirectDetails,
): Promise<void> {
  const { redirectUrl, requestId, tabId } = redirectDetails;
  if (!URL.canParse(redirectUrl)) {
    return;
  }
  const siteSettings = await readSiteSettings();
  const cleanedTarget = cleanForSite(redirectUrl, trackingRuleData, siteSettings);
  if (cleanedTarget.removed.length === 0) {
    return;
  }
  const { hostname, origin } = new URL(redirectUrl);
  const framingHostname =
    redirectDetails.type === "sub_frame" && URL.canParse(redirectDetails.initiator ?? "")
      ? new URL(redirectDetails.initiator ?? "").hostname
      : hostname;
  const isLeftAlone =
    (await readPreferences()).isPaused ||
    isSiteOff(siteSettings, hostname) ||
    isSiteOff(siteSettings, framingHostname) ||
    !(await chrome.permissions.contains({ origins: [`${origin}/*`] }));
  if (!isLeftAlone) {
    countedAfterRedirect = `${requestId} ${redirectUrl}`;
    if (await recordRedirectForTab(tabId, redirectUrl, cleanedTarget.url)) {
      await noticeInsistence(redirectDetails, redirectUrl, cleanedTarget.url);
    }
  }
}

/** The page each tab was last cleaned on, and how often in a row: a loop is over in seconds. */
const repeatedCleaningByTab = new Map<number, RepeatedCleaning>();

/**
 * Let a site through in this tab when it puts its tracker back each time it is removed, and open
 * the page again as the site wants it. Until then the page cannot load at all.
 *
 * @param redirectDetails - The redirect the cleaning was seen in.
 * @param trackedUrl - The address before the cleaning.
 * @param cleanUrl - The address after it.
 */
async function noticeInsistence(
  redirectDetails: chrome.webRequest.OnBeforeRedirectDetails,
  trackedUrl: string,
  cleanUrl: string,
): Promise<void> {
  const { documentLifecycle, tabId, type } = redirectDetails;
  if (type !== "main_frame" || documentLifecycle === "prerender") {
    return;
  }
  const repeatedCleaning = withCleaningNoted(
    repeatedCleaningByTab.get(tabId),
    cleanUrl,
    Date.now(),
  );
  repeatedCleaningByTab.set(tabId, repeatedCleaning);
  if (!isInsisting(repeatedCleaning)) {
    return;
  }
  repeatedCleaningByTab.delete(tabId);
  const { hostname } = new URL(trackedUrl);
  const sessionRules = await chrome.declarativeNetRequest.getSessionRules();
  await chrome.declarativeNetRequest.updateSessionRules(
    letThroughUpdate(sessionRules, tabId, hostname),
  );
  await takeBackCleanings(tabId, repeatedCleaning.count);
  // Only if the user has not gone elsewhere since.
  const tab = await chrome.tabs.get(tabId);
  const tabUrl = tab.pendingUrl ?? tab.url ?? "";
  if (URL.canParse(tabUrl) && new URL(tabUrl).hostname === hostname) {
    await chrome.tabs.update(tabId, { url: trackedUrl });
  }
}

/** Take cleanings that came to nothing back out of the tab's count and the running total. */
async function takeBackCleanings(tabId: number, cleaningCount: number): Promise<void> {
  const storageKey = tallyStorageKey(tabId);
  const storedItems = await chrome.storage.session.get(storageKey);
  const tabTally = withoutNewestCleanings(parseTabTally(storedItems[storageKey]), cleaningCount);
  await chrome.storage.session.set({ [storageKey]: tabTally });
  const storedTotal = await chrome.storage.local.get(lifetimeCleanedCountStorageKey);
  const lifetimeCount = parseLifetimeCount(storedTotal[lifetimeCleanedCountStorageKey]);
  await chrome.storage.local.set({
    [lifetimeCleanedCountStorageKey]: Math.max(0, lifetimeCount - cleaningCount),
  });
  await refreshCountBadge(tabId);
}

/** Note, for the popup, whose report had the page's address trimmed in a tab (AD-16). */
async function recordTrimmedReport(tabId: number, url: string, redirectUrl: string): Promise<void> {
  const company = companyOfTrimmedReport(url, redirectUrl);
  if (company === undefined) {
    return;
  }
  const storageKey = trimmedForStorageKey(tabId);
  const storedItems = await chrome.storage.session.get(storageKey);
  const companies = parseTrimmedFor(storedItems[storageKey]);
  if (!companies.includes(company)) {
    await chrome.storage.session.set({ [storageKey]: [...companies, company] });
  }
}

/** Forget a closed tab: its tally, the companies in it, and any site let through in it. */
async function forgetTab(closedTabId: number): Promise<void> {
  repeatedCleaningByTab.delete(closedTabId);
  await chrome.storage.session.remove([
    tallyStorageKey(closedTabId),
    trimmedForStorageKey(closedTabId),
  ]);
  const removeRuleIds = ruleIdsOfTab(
    await chrome.declarativeNetRequest.getSessionRules(),
    closedTabId,
  );
  if (removeRuleIds.length > 0) {
    await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds });
  }
}

/** Count what one redirect says was cleaned: by the browser's own redirect, or after a server's. */
async function recordRedirectEvent(
  redirectDetails: chrome.webRequest.OnBeforeRedirectDetails,
): Promise<void> {
  const { redirectUrl, requestId, tabId, url } = redirectDetails;
  if (`${requestId} ${url}` !== countedAfterRedirect) {
    const isCleaning = await recordRedirectForTab(tabId, url, redirectUrl);
    if (isCleaning) {
      await noticeInsistence(redirectDetails, url, redirectUrl);
    }
  }
  await recordCleaningAfterRedirect(redirectDetails);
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
    await setBadgeOf(tabId, heldBadge.text);
    return;
  }
  const preferences = await readPreferences();
  const storageKey = tallyStorageKey(tabId);
  const storedItems = await chrome.storage.session.get(storageKey);
  const cleanedLinkCount = parseTabTally(storedItems[storageKey]).cleanedLinkCount;
  const badgeText =
    preferences.showsCountOnButton && cleanedLinkCount > 0 ? String(cleanedLinkCount) : "";
  await setBadgeOf(tabId, badgeText);
}

/** Set the text on a tab's toolbar button. */
async function setBadgeOf(tabId: number, badgeText: string): Promise<void> {
  await chrome.action.setBadgeText({ tabId, text: badgeText }).catch((badgeError: unknown) => {
    // The tab may have closed since; nothing else can fail here.
    console.warn(`Plainlink: no button to update for tab ${tabId}`, badgeError);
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
    .filter((storageKey) => storageKey.startsWith(tallyStorageKeyPrefix))
    .map((storageKey) => Number(storageKey.slice(tallyStorageKeyPrefix.length)))
    .filter((tabId) => Number.isInteger(tabId) && tabId >= 0);
  for (const tabId of tabIds) {
    await refreshCountBadge(tabId);
  }
}

/** Copies run one after another, so none closes the offscreen document under another. */
let pendingCopy: Promise<unknown> = Promise.resolve();

/** Copy text once every copy asked for before it is done. */
function copyToClipboardInTurn(text: string): Promise<boolean> {
  const thisCopy = pendingCopy.then(() => copyThroughTheBrowser(text));
  // The next copy waits for this one, whether or not it works; its caller hears of a failure.
  pendingCopy = thisCopy.catch(() => undefined);
  return thisCopy;
}

/**
 * Copy text where this browser allows it: through the offscreen document in Chrome, closed again
 * soon after, or right here in Firefox's event page, which has a document of its own and no
 * offscreen API.
 */
async function copyThroughTheBrowser(text: string): Promise<boolean> {
  if (typeof chrome.offscreen === "undefined") {
    return copyToClipboard(text);
  }
  clearTimeout(closeOffscreenTimer);
  await ensureOffscreenDocument();
  try {
    const copyResult: unknown = await chrome.runtime.sendMessage({
      type: "copy-to-clipboard",
      text,
    });
    return copyResult === true;
  } finally {
    closeOffscreenTimer = setTimeout(() => {
      pendingCopy = pendingCopy.then(() => chrome.offscreen.closeDocument()).catch(() => undefined);
    }, offscreenIdleMilliseconds);
  }
}

/**
 * How long the offscreen document stays after a copy, in milliseconds. The browser finishes a copy
 * after it reports it done, and drops it if its document is gone by then.
 */
const offscreenIdleMilliseconds = 1_000;

/** The timer that closes the offscreen document once no copy has come for a while. */
let closeOffscreenTimer: ReturnType<typeof setTimeout> | undefined;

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
  const didCopy = await copyToClipboardInTurn(cleanLink);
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
  const didCopy = await copyToClipboardInTurn(cleanedText);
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
      console.warn("Plainlink: the page did not hand over its selection", messageError);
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
 * Show how a copy went on the tab's button for two seconds: a check, or "!" when it failed. A
 * copy that says nothing leaves the user pasting to find out.
 *
 * @param tabId - The tab the copy was asked for on.
 * @param copyAction - The copy; a failure is logged and shown, not thrown.
 */
async function showCopyOnButton(tabId: number, copyAction: () => Promise<void>): Promise<void> {
  const didCopy = await copyAction().then(
    () => true,
    (copyError: unknown) => {
      console.error("Plainlink: a copy failed", copyError);
      return false;
    },
  );
  const copyMark = didCopy ? "✓" : "!";
  const heldBadge: HeldBadge = {
    text: copyMark,
    untilMilliseconds: Date.now() + copiedBadgeMilliseconds,
  };
  copyBadgeHeldByTab.set(tabId, heldBadge);
  // The browser resets the button's text when a navigation commits, so the mark is put back as the
  // tab changes. Listened for only while a mark is held: each event would wake this worker.
  const putMarkBack = (updatedTabId: number): void => {
    if (updatedTabId === tabId) {
      void refreshCountBadge(tabId);
    }
  };
  chrome.tabs.onUpdated.addListener(putMarkBack);
  await setBadgeOf(tabId, copyMark);
  setTimeout(() => {
    chrome.tabs.onUpdated.removeListener(putMarkBack);
    // A second copy within the two seconds holds the button for its own.
    if (copyBadgeHeldByTab.get(tabId) === heldBadge) {
      copyBadgeHeldByTab.delete(tabId);
      void refreshCountBadge(tabId);
    }
  }, copiedBadgeMilliseconds);
}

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
  await showCopyOnButton(tabId, async () => {
    if (!isWebPage) {
      throw new ClipboardRefusedError("This page is not a web page, so it has no link to copy.");
    }
    await copyCleanLink(pageUrl);
  });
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
    console.error("Plainlink: rewriting the rules failed", ruleError);
  });
}

chrome.runtime.onInstalled.addListener((installDetails) => {
  queueRuleWrite();
  // Once, on a first install: what it does, why it asks for every site, the shortcut.
  if (installDetails.reason === "install") {
    void chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
  }
  if (hasContextMenus) {
    void writeContextMenus();
  }
});

/** Write the menu items anew: after an update the old ones may still be there. */
async function writeContextMenus(): Promise<void> {
  await chrome.contextMenus.removeAll();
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
    const { linkUrl, selectionText } = clickData;
    const tabId = clickedTab?.id;
    if (tabId === undefined) {
      return;
    }
    if (clickData.menuItemId === copyCleanLinkMenuId && linkUrl !== undefined) {
      void showCopyOnButton(tabId, () => copyCleanLink(linkUrl));
    }
    if (clickData.menuItemId === copyCleanLinksInSelectionMenuId && selectionText !== undefined) {
      void showCopyOnButton(tabId, () =>
        copySelectionWithCleanLinks(tabId, clickData.frameId ?? 0, selectionText),
      );
    }
    if (clickData.menuItemId === copyCleanPageLinkMenuId) {
      void copyCleanPageLink(tabId);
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
      .then(() => recordRedirectEvent(redirectDetails))
      .catch((tallyError: unknown) => {
        console.error("Plainlink: a tally write failed", tallyError);
      });
  },
  { urls: ["<all_urls>"], types: ["main_frame", "sub_frame"] },
);

// Only the reports the trimming rules can redirect, so nothing else wakes this worker.
chrome.webRequest.onBeforeRedirect.addListener(
  ({ tabId, url, redirectUrl }) => {
    if (tabId < 0) {
      return;
    }
    pendingTallyWrite = pendingTallyWrite
      .then(() => recordTrimmedReport(tabId, url, redirectUrl))
      .catch((tallyError: unknown) => {
        console.error("Plainlink: noting a trimmed report failed", tallyError);
      });
  },
  {
    urls: addressCollectors.flatMap(({ hosts }) => hosts.map((host) => `*://*.${host}/*`)),
    types: [...reportResourceTypes],
  },
);

// The browser resets a tab's button text when a navigation commits, after the count was set from
// the redirect. A page's content script asks for it back, and only while there is a count to show:
// listening to every tab's updates would wake this worker on every page for a setting off by default.
chrome.runtime.onMessage.addListener((message: unknown, sender) => {
  const tabId = sender.tab?.id;
  if (
    sender.id === chrome.runtime.id &&
    tabId !== undefined &&
    typeof message === "object" &&
    message !== null &&
    "type" in message &&
    message.type === "restore-count"
  ) {
    void refreshCountBadge(tabId);
  }
  return false;
});

chrome.tabs.onRemoved.addListener((closedTabId) => {
  void forgetTab(closedTabId);
});
