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
 * page holds it, line breaks included. It sends nothing anywhere and reads
 * nothing but the links themselves and the extension's settings.
 */

import { trimmedReferrerPolicy } from "./core/link-privacy.ts";
import { parsePreferences, preferencesStorageKey } from "./core/preferences.ts";
import { rewriteLink } from "./core/rewrite.ts";
import {
  defaultSiteSettings,
  isSiteOff,
  parseSiteSettings,
  type SiteSettings,
  siteSettingsStorageKey,
} from "./core/settings.ts";
import { trackingRuleData } from "./rules/data.ts";

/** Whether this page's site is turned off; links are left alone until the settings say not. */
let isThisSiteOff = true;

/** The settings, whose kept names stay in an unwrapped link. */
let currentSiteSettings: SiteSettings = defaultSiteSettings;

/** Clean one link: unwrap it, drop its ping, cap its referrer policy; nothing on a site off. */
function cleanLinkElement(link: HTMLAnchorElement): void {
  if (isThisSiteOff) {
    return;
  }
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
}

/** Read the settings, then clean the page's links once it has them, if the site is on. */
async function startCleaningLinks(): Promise<void> {
  await readWhetherThisSiteIsOff();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", cleanEveryLink, { once: true });
  } else {
    cleanEveryLink();
  }
}

// A pause, a site turned off or a name kept reaches pages already open, without a reload: links
// pressed afterwards follow the new settings (the review of 2026-11-04).
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (
    areaName === "local" &&
    (siteSettingsStorageKey in changes || preferencesStorageKey in changes)
  ) {
    void readWhetherThisSiteIsOff();
  }
});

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
  return false;
});

void startCleaningLinks();
