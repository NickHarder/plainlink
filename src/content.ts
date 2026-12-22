/**
 * The content script: on every page, for each link,
 * - replaces a link through a redirect wrapper or an AMP page with its cleaned destination, and
 *   cuts an Amazon product link to `/dp/<id>`, so a click goes straight there and hovering shows
 *   where it goes (src/core/rewrite.ts);
 * - on X, points a `t.co` link at the destination its own text gives (src/core/shown-destination.ts);
 * - removes its `ping` attribute, so the click sends no tracking beacon;
 * - replaces a referrer policy that sends the page's full address to other sites, on the link or
 *   in the page's `<meta name="referrer">` (AD-10; a header's is the browser rules' to replace).
 * Links a page adds later are handled soon after, and again when pressed, focused, clicked or
 * right-clicked, inside open shadow roots too, since some pages wrap a link only as it is pressed.
 * It does nothing on a site the user turned off, in a frame inside one, or anywhere while cleaning
 * is paused. When the user copies selected text with clean links, it hands the background the
 * selection as the page holds it, line breaks included. When a page adds to what the user copies
 * (a "Read more at" trailer, invisible tracing characters), it puts the selection back on the
 * clipboard (src/core/copy-additions.ts). Paid Link: it puts a small "Paid" mark after each link
 * that earns the writer a commission (src/core/paid-link.ts, src/paid-link-mark.ts), once the page
 * has loaded and as it adds links, and tells the popup how many there are per program. It never
 * changes those links' commission. It sends nothing anywhere and reads nothing but the links
 * themselves and the extension's settings.
 */

import { cleanForSite } from "./core/clean-url.ts";
import { textWithoutCopyAdditions } from "./core/copy-additions.ts";
import { isHostToRead } from "./core/link-hosts.ts";
import { trimmedMetaReferrerPolicy, trimmedReferrerPolicy } from "./core/link-privacy.ts";
import { type PaidLinkCounts, paidProgramOfLink, withPaidLinkCounted } from "./core/paid-link.ts";
import { type Preferences, parsePreferences, preferencesStorageKey } from "./core/preferences.ts";
import { rewriteLink } from "./core/rewrite.ts";
import {
  defaultSiteSettings,
  isSiteOff,
  parseSiteSettings,
  type SiteSettings,
  siteSettingsStorageKey,
} from "./core/settings.ts";
import { isPageOfX, isShortLinkOfX, shownDestinationOf } from "./core/shown-destination.ts";
import { translate } from "./i18n/messages.ts";
import { createPaidMark, isPaidMark, paidMarkTagName } from "./paid-link-mark.ts";
import { trackingRuleData } from "./rules/data.ts";

/** Whether this page is turned off; links are left alone until the settings say not. */
let isThisPageOff = true;

/** The settings, whose kept names stay in an unwrapped link. */
let currentSiteSettings: SiteSettings = defaultSiteSettings;

/** Whether Paid Link's marks are wanted here: the preference on and the site on. */
let isMarkingPaidLinks = false;

/** Whether the page has settled enough for marks to be added to it (see `whenPageHasSettled`). */
let hasPageSettled = false;

/** What was found out about a link: the address it had then, and the program it pays through. */
interface JudgedLink {
  readonly href: string;
  readonly programName: string | undefined;
}

/** Each link judged so far. A link whose address the page changed since is judged again. */
const judgedLinks = new WeakMap<HTMLAnchorElement, JudgedLink>();

/** Each marked link's mark, and the program it names. */
const markOfLink = new WeakMap<
  HTMLAnchorElement,
  { readonly element: HTMLElement; readonly programName: string }
>();

/** The marks put on the page since the last batch, to see whether the page lets them be. */
let newestMarks: HTMLElement[] = [];

/** How many batches in a row found the page had taken the newest marks away. */
let refusedBatchCount = 0;

/** After this many, the page is left without marks: each new one makes it draw itself again. */
const refusedBatchLimit = 5;

/**
 * Notice a page that draws itself again whenever it finds a mark, and stop marking it: the two
 * would go on for ever.
 */
function noticeRefusedMarks(): void {
  if (newestMarks.length === 0) {
    return;
  }
  refusedBatchCount = newestMarks.some((paidMark) => paidMark.isConnected)
    ? 0
    : refusedBatchCount + 1;
  newestMarks = [];
}

/** Whether a link can be wrapped, shortened or paid, told without parsing its address. */
function isLinkToRead(link: HTMLAnchorElement): boolean {
  return isHostToRead(link.hostname) || link.rel.includes("sponsored");
}

/**
 * The program a link pays through, judged from the address the page wrote, before Plainlink
 * rewrites it, and remembered for as long as the link keeps that address.
 */
function paidProgramOf(link: HTMLAnchorElement): string | undefined {
  const href = link.href;
  const judgedLink = judgedLinks.get(link);
  if (judgedLink?.href === href) {
    return judgedLink.programName;
  }
  const programName = paidProgramOfLink(
    {
      url: href,
      relTokens: [...link.relList].map((relToken) => relToken.toLowerCase()),
      pageHostname: location.hostname,
    },
    translate("sponsoredBySite"),
  );
  judgedLinks.set(link, { href, programName });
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

/** Mark a paid link, move its mark back if the page moved it, or take the mark of one not paid. */
function updateMarkOf(link: HTMLAnchorElement, programName: string | undefined): void {
  const existingMark = markOfLink.get(link);
  if (programName === undefined || !canTakeMark(link)) {
    existingMark?.element.remove();
    return;
  }
  if (existingMark?.programName === programName) {
    if (!existingMark.element.isConnected || link.nextSibling !== existingMark.element) {
      link.after(existingMark.element);
    }
    return;
  }
  existingMark?.element.remove();
  const paidMark = createPaidMark(programName);
  markOfLink.set(link, { element: paidMark, programName });
  link.after(paidMark);
  newestMarks.push(paidMark);
}

/** Whether this is one of X's pages, whose short links say where they go. */
const isOnX = isPageOfX(location.hostname);

/** Point one of X's short links at the destination its own text gives, cleaned. */
function skipShortAddressOfX(link: HTMLAnchorElement): void {
  const destination = shownDestinationOf(
    [...link.childNodes].map((childNode) => ({
      text: childNode.textContent ?? "",
      isHidden: childNode instanceof Element && childNode.getAttribute("aria-hidden") === "true",
    })),
  );
  if (destination !== undefined) {
    link.href = isSiteOff(currentSiteSettings, new URL(destination).hostname)
      ? destination
      : cleanForSite(destination, trackingRuleData, currentSiteSettings).url;
  }
}

/** Clean one link: unwrap it, drop its ping, cap a referrer policy that leaks. */
function cleanLinkElement(link: HTMLAnchorElement): void {
  if (link.hasAttribute("ping")) {
    link.removeAttribute("ping");
  }
  if (link.hasAttribute("referrerpolicy")) {
    const cappedPolicy = trimmedReferrerPolicy(link.referrerPolicy);
    if (cappedPolicy !== undefined) {
      link.referrerPolicy = cappedPolicy;
    }
  }
  if (isOnX && isShortLinkOfX(link.hostname)) {
    skipShortAddressOfX(link);
  }
  if (!isLinkToRead(link)) {
    return;
  }
  // Judge the commission from the address the page wrote, before it is rewritten.
  const programName = paidProgramOf(link);
  const rewrittenTarget = rewriteLink(link.href, trackingRuleData, currentSiteSettings, {
    honourSitesOff: true,
  });
  if (rewrittenTarget !== undefined && rewrittenTarget !== link.href) {
    link.href = rewrittenTarget;
    judgedLinks.set(link, { href: link.href, programName });
  }
}

/** Mark one link, if marks are wanted and the page has settled. */
function markLinkElement(link: HTMLAnchorElement): void {
  if (!isMarkingPaidLinks || !hasPageSettled || refusedBatchCount >= refusedBatchLimit) {
    return;
  }
  if (isLinkToRead(link) || judgedLinks.has(link)) {
    updateMarkOf(link, paidProgramOf(link));
  }
}

/** Run something on every link in a part of the page, the part itself included. */
function forEachLinkIn(container: ParentNode, handleLink: (link: HTMLAnchorElement) => void): void {
  if (container instanceof HTMLAnchorElement && container.hasAttribute("href")) {
    handleLink(container);
  }
  for (const link of container.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    // An SVG drawing's `a` matches too, and has none of an HTML link's properties.
    if (link instanceof HTMLAnchorElement) {
      handleLink(link);
    }
  }
}

/** Replace the page's own referrer policy when it sends the full address to other sites. */
function capPageReferrerPolicy(): void {
  for (const referrerMeta of document.querySelectorAll<HTMLMetaElement>(
    'meta[name="referrer" i]',
  )) {
    const cappedPolicy = trimmedMetaReferrerPolicy(referrerMeta.content);
    if (cappedPolicy !== undefined) {
      referrerMeta.content = cappedPolicy;
    }
  }
}

/** Take every mark off the page, when the marks are turned off, the site off or Plainlink paused. */
function removeEveryPaidMark(): void {
  for (const paidMark of document.querySelectorAll(paidMarkTagName)) {
    paidMark.remove();
  }
}

/** Parts of the page added since the last batch, handled together. */
const addedContainers = new Set<ParentNode>();

/** Links whose address the page changed since the last batch: their mark may no longer hold. */
const readdressedLinks = new Set<HTMLAnchorElement>();

/** How long changes are gathered before they are handled, in milliseconds. */
const batchDelayMilliseconds = 50;

/** Whether a batch is waiting. */
let isBatchScheduled = false;

/** Whether a link was taken off the page since the last batch, perhaps leaving its mark behind. */
let hasRemovedLinks = false;

/** Take off each mark whose link is gone: beside other text, it would say something untrue. */
function removeMarksWithoutLink(): void {
  for (const paidMark of document.querySelectorAll(paidMarkTagName)) {
    const link = paidMark.previousElementSibling;
    if (!(link instanceof HTMLAnchorElement) || markOfLink.get(link)?.element !== paidMark) {
      paidMark.remove();
    }
  }
}

/** Clean and mark the links in everything the page added or changed since the last batch. */
function handleBatch(): void {
  isBatchScheduled = false;
  const containers = [...addedContainers];
  const links = [...readdressedLinks];
  addedContainers.clear();
  readdressedLinks.clear();
  if (isThisPageOff) {
    return;
  }
  noticeRefusedMarks();
  for (const addedContainer of containers) {
    if (addedContainer.isConnected) {
      forEachLinkIn(addedContainer, (link) => {
        cleanLinkElement(link);
        markLinkElement(link);
      });
    }
  }
  if (hasRemovedLinks) {
    hasRemovedLinks = false;
    removeMarksWithoutLink();
  }
  // Only the mark: rewriting an address the page just wrote could go back and forth for ever. The
  // link is cleaned when it is pressed.
  for (const readdressedLink of links) {
    markLinkElement(readdressedLink);
  }
}

/** Lists that load as the reader scrolls are handled too: watch what the page adds. */
const pageObserver = new MutationObserver((mutationRecords) => {
  for (const mutationRecord of mutationRecords) {
    if (
      mutationRecord.target instanceof HTMLAnchorElement &&
      mutationRecord.type === "attributes"
    ) {
      readdressedLinks.add(mutationRecord.target);
    }
    for (const removedNode of mutationRecord.removedNodes) {
      hasRemovedLinks ||= removedNode instanceof HTMLAnchorElement && markOfLink.has(removedNode);
    }
    for (const addedNode of mutationRecord.addedNodes) {
      const mayHoldLinks =
        addedNode instanceof HTMLAnchorElement ||
        (addedNode instanceof Element &&
          addedNode.firstElementChild !== null &&
          !isPaidMark(addedNode));
      if (mayHoldLinks) {
        addedContainers.add(addedNode);
      }
    }
  }
  if (!isBatchScheduled && (hasRemovedLinks || addedContainers.size + readdressedLinks.size > 0)) {
    // A timer, not an animation frame: a tab in the background draws none, and would gather parts
    // of the page for as long as it stays there.
    isBatchScheduled = true;
    setTimeout(handleBatch, batchDelayMilliseconds);
  }
});

/** How many paid links this page holds, per program, whether or not they carry a mark. */
function countPaidLinks(): PaidLinkCounts {
  let paidLinkCounts: PaidLinkCounts = {};
  forEachLinkIn(document, (link) => {
    const programName =
      isLinkToRead(link) || judgedLinks.has(link) ? paidProgramOf(link) : undefined;
    if (programName !== undefined) {
      paidLinkCounts = withPaidLinkCounted(paidLinkCounts, programName);
    }
  });
  return paidLinkCounts;
}

/** Bring the whole page in line with the settings: clean and mark its links, or leave it alone. */
function applySettingsToPage(): void {
  if (!isMarkingPaidLinks) {
    removeEveryPaidMark();
  }
  if (isThisPageOff) {
    pageObserver.disconnect();
    return;
  }
  capPageReferrerPolicy();
  forEachLinkIn(document, (link) => {
    cleanLinkElement(link);
    markLinkElement(link);
  });
  pageObserver.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributeFilter: ["href"],
  });
}

/** Clean the link an event happened on, if it happened on or inside one, shadow roots included. */
function cleanLinkOfEvent(event: Event): void {
  if (isThisPageOff) {
    return;
  }
  const link = event
    .composedPath()
    .find((eventNode) => eventNode instanceof HTMLAnchorElement && eventNode.hasAttribute("href"));
  if (link instanceof HTMLAnchorElement) {
    capPageReferrerPolicy();
    cleanLinkElement(link);
  }
}

// The press comes first; the click after it catches a page that wraps the link as it is pressed.
for (const eventName of [
  "mousedown",
  "touchstart",
  "focusin",
  "click",
  "auxclick",
  "contextmenu",
]) {
  document.addEventListener(eventName, cleanLinkOfEvent, { capture: true, passive: true });
}

/**
 * Whether this page's site is off, or the site of any page it is framed in: turning a site off has
 * to reach the frames it is built from.
 */
function isPageOnSiteOff(siteSettings: SiteSettings): boolean {
  const framingHostnames = [...location.ancestorOrigins]
    .filter((ancestorOrigin) => URL.canParse(ancestorOrigin))
    .map((ancestorOrigin) => new URL(ancestorOrigin).hostname);
  return [location.hostname, ...framingHostnames].some((hostname) =>
    isSiteOff(siteSettings, hostname),
  );
}

/** Read the settings and preferences, and decide whether this page's links are left alone. */
async function readSettings(): Promise<Preferences> {
  const storedItems = await chrome.storage.local.get([
    siteSettingsStorageKey,
    preferencesStorageKey,
  ]);
  const preferences = parsePreferences(storedItems[preferencesStorageKey]);
  currentSiteSettings = parseSiteSettings(storedItems[siteSettingsStorageKey]);
  // Paused everywhere is off here too: the page's links are left as they are.
  isThisPageOff = preferences.isPaused || isPageOnSiteOff(currentSiteSettings);
  isMarkingPaidLinks = !isThisPageOff && preferences.marksPaidLinks;
  return preferences;
}

/** The longest the marks wait for a slow page's load, in milliseconds after its links are there. */
const longestWaitForLoadMilliseconds = 3_000;

/**
 * Run something once the page has loaded, or soon enough if its load drags on. A page built by a
 * framework compares its elements with what it expects as it starts, and an extra one among them
 * makes it draw the page again.
 */
function whenPageHasSettled(continueWith: () => void): void {
  if (document.readyState === "complete") {
    continueWith();
    return;
  }
  const waitTimer = setTimeout(continueOnce, longestWaitForLoadMilliseconds);
  function continueOnce(): void {
    clearTimeout(waitTimer);
    window.removeEventListener("load", continueOnce);
    // After the page's own load handlers.
    setTimeout(continueWith, 0);
  }
  window.addEventListener("load", continueOnce, { once: true });
}

/** Clean the page's links once it has them, then mark the paid ones once it has settled. */
function startOnPage(): void {
  applySettingsToPage();
  whenPageHasSettled(() => {
    hasPageSettled = true;
    if (isMarkingPaidLinks) {
      forEachLinkIn(document, markLinkElement);
    }
  });
}

/** Read the settings, then start as soon as the page has its links. */
async function startOnceReady(): Promise<void> {
  const preferences = await readSettings();
  if (preferences.showsCountOnButton && window === window.top) {
    // The browser cleared the count from the toolbar button as this page came in.
    void chrome.runtime.sendMessage({ type: "restore-count" });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startOnPage, { once: true });
  } else {
    startOnPage();
  }
}

// A pause, a site turned off or a name kept reaches pages already open, without a reload.
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (
    areaName === "local" &&
    (siteSettingsStorageKey in changes || preferencesStorageKey in changes)
  ) {
    void readSettings().then(() => {
      if (document.readyState !== "loading") {
        applySettingsToPage();
      }
    });
  }
});

/** The selection as HTML, its links absolute, so a paste keeps its formatting. */
function selectionAsHtml(selection: Selection): string {
  const holder = document.createElement("div");
  for (let rangeIndex = 0; rangeIndex < selection.rangeCount; rangeIndex += 1) {
    holder.append(selection.getRangeAt(rangeIndex).cloneContents());
  }
  for (const paidMark of holder.querySelectorAll(paidMarkTagName)) {
    paidMark.remove();
  }
  for (const link of holder.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    link.setAttribute("href", link.href);
  }
  return holder.innerHTML;
}

/**
 * Undo what the page added to a copy, once every handler of the page has run. Only a page that
 * took the copy over (it prevented the browser's own) can have added anything; the browser's own
 * copy is the selection. The rich copy carries the same addition, so it is made again from the
 * selection.
 */
function undoCopyAdditions(event: ClipboardEvent): void {
  const clipboardData = event.clipboardData;
  const selection = window.getSelection();
  if (
    isThisPageOff ||
    !event.defaultPrevented ||
    clipboardData === null ||
    selection === null ||
    isInEditor(event)
  ) {
    return;
  }
  const restoredText = textWithoutCopyAdditions(
    clipboardData.getData("text/plain"),
    selection.toString(),
    location.hostname,
  );
  if (restoredText === undefined) {
    return;
  }
  const hadRichCopy = clipboardData.getData("text/html") !== "";
  clipboardData.clearData();
  clipboardData.setData("text/plain", restoredText);
  if (hadRichCopy) {
    clipboardData.setData("text/html", selectionAsHtml(selection));
  }
}

/** Whether a copy came from something the user writes in: what an editor copies is its own. */
function isInEditor(event: Event): boolean {
  return event
    .composedPath()
    .some(
      (eventNode) =>
        eventNode instanceof HTMLTextAreaElement ||
        eventNode instanceof HTMLInputElement ||
        (eventNode instanceof HTMLElement && eventNode.isContentEditable),
    );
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
    sendResponse(isThisPageOff ? {} : countPaidLinks());
  }
  return false;
});

void startOnceReady();
