/**
 * The background service worker. It keeps the dynamic ruleset equal to what the bundled rule data
 * and the user's settings describe (ARCHITECTURE.md, AD-01), records each cleaning the browser does
 * in the tab's tally (AD-05), and serves the "Copy clean link" menu item (AD-06). It makes no
 * network request of its own.
 */
import { copyToClipboard } from "./clipboard.ts";
import { cleanForSite } from "./core/clean-url.ts";
import { buildDynamicRules } from "./core/dnr-rules.ts";
import { parseSiteSettings, type SiteSettings, siteSettingsStorageKey } from "./core/settings.ts";
import { parseTabTally, recordRedirect, tallyStorageKey } from "./core/tally.ts";
import { unwrapRedirect } from "./core/unwrap.ts";
import { ClipboardRefusedError } from "./errors.ts";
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

/** Replace every dynamic rule with the ones the bundled data and the stored settings describe. */
async function writeDynamicRules(): Promise<void> {
  const siteSettings = await readSiteSettings();
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
  const existingRuleIds = existingRules.map((existingRule) => existingRule.id);
  const dynamicRules = buildDynamicRules(trackingRuleData, siteSettings);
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
    unwrapRedirect(linkUrl, trackingRuleData, siteSettings, { honourSitesOff: false }) ??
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

chrome.runtime.onInstalled.addListener(() => {
  queueRuleWrite();
  chrome.contextMenus.create({
    id: copyCleanLinkMenuId,
    title: "Copy clean link",
    contexts: ["link"],
    targetUrlPatterns: ["http://*/*", "https://*/*"],
  });
});

chrome.runtime.onStartup.addListener(() => {
  queueRuleWrite();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && siteSettingsStorageKey in changes) {
    queueRuleWrite();
  }
});

chrome.contextMenus.onClicked.addListener((clickData) => {
  if (clickData.menuItemId === copyCleanLinkMenuId && clickData.linkUrl !== undefined) {
    void copyCleanLink(clickData.linkUrl);
  }
});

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

chrome.tabs.onRemoved.addListener((closedTabId) => {
  void chrome.storage.session.remove(tallyStorageKey(closedTabId));
});
