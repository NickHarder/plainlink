/**
 * The content script: on every page, for each link,
 * - replaces a link through a redirect wrapper or an AMP page with its cleaned destination, and
 *   cuts an Amazon product link to `/dp/<id>`, so a click goes straight there and hovering shows
 *   where it goes (src/core/rewrite.ts);
 * - removes its `ping` attribute, so the click sends no tracking beacon;
 * - caps its referrer policy, so another site learns only this page's origin (AD-10).
 * Links a page adds later are handled the moment they are pressed, focused or touched, before the
 * click. It does nothing on a site the user turned off, or anywhere while cleaning is paused. When
 * the user copies selected text with clean links, it hands the background the selection as the
 * page holds it, line breaks included. When a page adds to what the user copies (a "Read more at"
 * trailer, invisible tracing characters), it puts the selection back on the clipboard
 * (src/core/copy-additions.ts). Paid Link: it puts a small "Paid" mark after each link that
 * earns the writer a commission (src/core/paid-link.ts, src/paid-link-mark.ts), on load and as the
 * page adds links, and tells the popup how many there are per program. It never changes those
 * links' commission. It sends nothing anywhere and reads nothing but the links themselves and the
 * extension's settings.
 */

import { textWithoutCopyAdditions } from "./core/copy-additions.ts";
import { trimmedReferrerPolicy } from "./core/link-privacy.ts";
import { type PaidLinkCounts, paidProgramOfLink, withPaidLinkCounted } from "./core/paid-link.ts";
import { parsePreferences, preferencesStorageKey } from "./core/preferences.ts";
import { rewriteLink } from "./core/rewrite.ts";
import {
  defaultSiteSettings,
  isSiteOff,
  parseSiteSettings,
  type SiteSettings,
  siteSettingsStorageKey,
} from "./core/settings.ts";
import { translate } from "./i18n/messages.ts";
import { createPaidMark, isPaidMark, paidMarkTagName } from "./paid-link-mark.ts";
import { trackingRuleData } from "./rules/data.ts";

/** Whether this page's site is turned off; links are left alone until the settings say not. */
let isThisSiteOff = true;

/** The settings, whose kept names stay in an unwrapped link. */
let currentSiteSettings: SiteSettings = defaultSiteSettings;

/** Whether Paid Link's marks are wanted here: the preference on and the site on. */
let isMarkingPaidLinks = false;

/** The program each paid link found on this page pays through, from its address as written. */
const programOfPaidLink = new WeakMap<HTMLAnchorElement, string>();

/** Each marked link's mark, so a link is marked once and its mark can be taken away. */
const markOfLink = new WeakMap<HTMLAnchorElement, HTMLElement>();

/**
 * The program a link pays through, judged once from the address the page wrote, before Plainlink
 * rewrites it, and remembered.
 */
function paidProgramOf(link: HTMLAnchorElement): string | undefined {
  if (programOfPaidLink.has(link)) {
    return programOfPaidLink.get(link);
  }
  const programName = paidProgramOfLink(
    {
      url: link.href,
      relTokens: [...link.relList].map((relToken) => relToken.toLowerCase()),
      pageHostname: location.hostname,
    },
    translate("sponsoredBySite"),
  );
  if (programName !== undefined) {
    programOfPaidLink.set(link, programName);
  }
  return programName;
}

/**
 * Whether a mark may go after this link: it has text to sit beside (an image-only link is often a
 * card whose layout a pill would break), and it is not in something the user is editing, where an
 * inserted element would end up in what they write.
 */
function canTakeMark(link: HTMLAnchorElement): boolean {
  return (link.textContent ?? "").trim() !== "" && !link.isContentEditable;
}

/** Mark one link if it is paid and marks are wanted; put its mark back if the page moved it. */
function markLinkIfPaid(link: HTMLAnchorElement): void {
  if (!isMarkingPaidLinks) {
    return;
  }
  const programName = paidProgramOf(link);
  if (programName === undefined || !canTakeMark(link)) {
    return;
  }
  const existingMark = markOfLink.get(link);
  if (existingMark?.isConnected && link.nextElementSibling === existingMark) {
    return;
  }
  const paidMark = existingMark ?? createPaidMark(programName);
  markOfLink.set(link, paidMark);
  link.after(paidMark);
}

/** Mark every paid link inside a part of the page. */
function markPaidLinksIn(container: ParentNode): void {
  if (container instanceof HTMLAnchorElement && container.hasAttribute("href")) {
    markLinkIfPaid(container);
  }
  for (const link of container.querySelectorAll("a[href]")) {
    if (link instanceof HTMLAnchorElement) {
      markLinkIfPaid(link);
    }
  }
}

/** Take every mark off the page, when the marks are turned off, the site off or Plainlink paused. */
function removeEveryPaidMark(): void {
  for (const paidMark of document.querySelectorAll(paidMarkTagName)) {
    paidMark.remove();
  }
}

/** Parts of the page added since the last batch, marked together once per frame. */
const addedContainers = new Set<ParentNode>();

/** Whether a batch is waiting for the next frame. */
let isBatchScheduled = false;

/** Mark the paid links in everything added since the last frame. */
function markAddedContainers(): void {
  isBatchScheduled = false;
  for (const addedContainer of addedContainers) {
    markPaidLinksIn(addedContainer);
  }
  addedContainers.clear();
}

/** Lists that load as the reader scrolls get their marks too: watch what the page adds. */
const addedLinksObserver = new MutationObserver((mutationRecords) => {
  if (!isMarkingPaidLinks) {
    return;
  }
  for (const mutationRecord of mutationRecords) {
    for (const addedNode of mutationRecord.addedNodes) {
      if (addedNode instanceof Element && !isPaidMark(addedNode)) {
        addedContainers.add(addedNode);
      }
    }
  }
  if (addedContainers.size > 0 && !isBatchScheduled) {
    isBatchScheduled = true;
    requestAnimationFrame(markAddedContainers);
  }
});

/** How many paid links this page holds, per program, whether or not they carry a mark. */
function countPaidLinks(): PaidLinkCounts {
  let paidLinkCounts: PaidLinkCounts = {};
  for (const link of document.querySelectorAll("a[href]")) {
    const programName = link instanceof HTMLAnchorElement ? paidProgramOf(link) : undefined;
    if (programName !== undefined) {
      paidLinkCounts = withPaidLinkCounted(paidLinkCounts, programName);
    }
  }
  return paidLinkCounts;
}

/** Put the marks on, or take them off, to match the settings. */
function applyPaidMarks(): void {
  if (!isMarkingPaidLinks) {
    addedLinksObserver.disconnect();
    removeEveryPaidMark();
    return;
  }
  markPaidLinksIn(document);
  addedLinksObserver.observe(document.documentElement, { childList: true, subtree: true });
}

/** Clean one link: unwrap it, drop its ping, cap its referrer policy; nothing on a site off. */
function cleanLinkElement(link: HTMLAnchorElement): void {
  if (isThisSiteOff) {
    return;
  }
  // Judge the commission from the address the page wrote, before it is rewritten.
  paidProgramOf(link);
  const rewrittenTarget = rewriteLink(link.href, trackingRuleData, currentSiteSettings, {
    honourSitesOff: true,
  });
  if (rewrittenTarget !== undefined && rewrittenTarget !== link.href) {
    link.href = rewrittenTarget;
  }
  if (link.hasAttribute("ping")) {
    link.removeAttribute("ping");
  }
  const cappedPolicy = trimmedReferrerPolicy(link.referrerPolicy);
  if (cappedPolicy !== undefined) {
    link.referrerPolicy = cappedPolicy;
  }
}

/** Clean the link an event happened on, if it happened on or inside one. */
function cleanLinkOfEvent(event: Event): void {
  const eventTarget = event.target;
  if (!(eventTarget instanceof Element)) {
    return;
  }
  const link = eventTarget.closest("a[href]");
  if (link instanceof HTMLAnchorElement) {
    cleanLinkElement(link);
  }
}

/** Clean every link already on the page. */
function cleanEveryLink(): void {
  for (const link of document.querySelectorAll("a[href]")) {
    if (link instanceof HTMLAnchorElement) {
      cleanLinkElement(link);
    }
  }
}

for (const eventName of ["mousedown", "touchstart", "keydown", "focusin"]) {
  document.addEventListener(eventName, cleanLinkOfEvent, { capture: true, passive: true });
}

/** Read the settings and preferences, and decide whether this page's links are left alone. */
async function readWhetherThisSiteIsOff(): Promise<void> {
  const storedItems = await chrome.storage.local.get([
    siteSettingsStorageKey,
    preferencesStorageKey,
  ]);
  const siteSettings = parseSiteSettings(storedItems[siteSettingsStorageKey]);
  const preferences = parsePreferences(storedItems[preferencesStorageKey]);
  currentSiteSettings = siteSettings;
  // Paused everywhere is off here too: the page's links are left as they are.
  isThisSiteOff = preferences.isPaused || isSiteOff(siteSettings, location.hostname);
  isMarkingPaidLinks = !isThisSiteOff && preferences.marksPaidLinks;
}

/** Read the settings, then clean the page's links once it has them, if the site is on. */
async function startCleaningLinks(): Promise<void> {
  await readWhetherThisSiteIsOff();
  // Marks first: they judge each link from the address the page wrote.
  const markThenClean = (): void => {
    applyPaidMarks();
    cleanEveryLink();
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", markThenClean, { once: true });
  } else {
    markThenClean();
  }
}

// A pause, a site turned off or a name kept reaches pages already open, without a reload: links
// pressed afterwards follow the new settings (the review of 2026-11-04).
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (
    areaName === "local" &&
    (siteSettingsStorageKey in changes || preferencesStorageKey in changes)
  ) {
    void readWhetherThisSiteIsOff().then(() => {
      if (document.readyState !== "loading") {
        applyPaidMarks();
      }
    });
  }
});

/**
 * Undo what the page added to a copy, once every handler of the page has run. Only a page that
 * took the copy over (it prevented the browser's own) can have added anything; the browser's own
 * copy is the selection. The rich copy goes too, since it carries the same addition: the paste is
 * the selection as plain text.
 */
function undoCopyAdditions(event: ClipboardEvent): void {
  const clipboardData = event.clipboardData;
  if (isThisSiteOff || !event.defaultPrevented || clipboardData === null) {
    return;
  }
  const selectedText = window.getSelection()?.toString() ?? "";
  const restoredText = textWithoutCopyAdditions(clipboardData.getData("text/plain"), selectedText);
  if (restoredText === undefined) {
    return;
  }
  clipboardData.clearData();
  clipboardData.setData("text/plain", restoredText);
}

// A listener added to the window while the copy is on its way down runs after every listener the
// page put on the window, so it sees what the page's handlers left on the clipboard.
window.addEventListener(
  "copy",
  () => {
    window.addEventListener("copy", undoCopyAdditions, { once: true });
  },
  { capture: true },
);

// "Copy with clean links" asks the page for its selection: the menu's own copy of it has its line
// breaks turned into spaces (DV-19). Only the extension itself may ask, and only for this.
chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  if (
    sender.id === chrome.runtime.id &&
    typeof message === "object" &&
    message !== null &&
    "type" in message &&
    message.type === "read-selection"
  ) {
    sendResponse(window.getSelection()?.toString() ?? "");
  }
  // The popup asks the top frame how many paid links this page holds.
  if (
    sender.id === chrome.runtime.id &&
    typeof message === "object" &&
    message !== null &&
    "type" in message &&
    message.type === "read-paid-links" &&
    window === window.top
  ) {
    sendResponse(isThisSiteOff ? {} : countPaidLinks());
  }
  return false;
});

void startCleaningLinks();
