/**
 * The content script: on every page, replaces each link through a known redirect wrapper with its
 * cleaned destination, so a click goes straight there and hovering shows where it goes. Links a
 * page adds later are handled the moment they are pressed, focused or touched, before the click.
 * It does nothing on a site the user turned off. It sends nothing anywhere and reads nothing but
 * the links' own `href` and the extension's settings.
 */
import {
  defaultSiteSettings,
  isSiteOff,
  parseSiteSettings,
  type SiteSettings,
  siteSettingsStorageKey,
} from "./core/settings.ts";
import { unwrapRedirect } from "./core/unwrap.ts";
import { trackingRuleData } from "./rules/data.ts";

/** Whether this page's site is turned off; links are left alone until the settings say not. */
let isThisSiteOff = true;

/** The settings, whose kept names stay in an unwrapped link. */
let currentSiteSettings: SiteSettings = defaultSiteSettings;

/** Put a wrapped link's cleaned destination in its place; leave every other link alone. */
function unwrapLink(link: HTMLAnchorElement): void {
  if (isThisSiteOff) {
    return;
  }
  const unwrappedTarget = unwrapRedirect(link.href, trackingRuleData, currentSiteSettings, {
    honourSitesOff: true,
  });
  if (unwrappedTarget !== undefined && unwrappedTarget !== link.href) {
    link.href = unwrappedTarget;
  }
}

/** Unwrap the link an event happened on, if it happened on or inside one. */
function unwrapLinkOfEvent(event: Event): void {
  const eventTarget = event.target;
  if (!(eventTarget instanceof Element)) {
    return;
  }
  const link = eventTarget.closest("a[href]");
  if (link instanceof HTMLAnchorElement) {
    unwrapLink(link);
  }
}

/** Unwrap every link already on the page. */
function unwrapEveryLink(): void {
  for (const link of document.querySelectorAll("a[href]")) {
    if (link instanceof HTMLAnchorElement) {
      unwrapLink(link);
    }
  }
}

for (const eventName of ["mousedown", "touchstart", "keydown", "focusin"]) {
  document.addEventListener(eventName, unwrapLinkOfEvent, { capture: true, passive: true });
}

/** Read the settings, then unwrap the page's links once it has them, if the site is on. */
async function startUnwrapping(): Promise<void> {
  const storedItems = await chrome.storage.local.get(siteSettingsStorageKey);
  const siteSettings = parseSiteSettings(storedItems[siteSettingsStorageKey]);
  currentSiteSettings = siteSettings;
  isThisSiteOff = isSiteOff(siteSettings, location.hostname);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", unwrapEveryLink, { once: true });
  } else {
    unwrapEveryLink();
  }
}

void startUnwrapping();
