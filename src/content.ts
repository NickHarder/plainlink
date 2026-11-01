/**
 * The content script: on every page, replaces each link through a known redirect wrapper with its
 * cleaned destination, so a click goes straight there and hovering shows where it goes. Links a
 * page adds later are handled the moment they are pressed, focused or touched, before the click.
 * It sends nothing anywhere and reads nothing but the links' own `href`.
 */
import { unwrapRedirect } from "./core/unwrap.ts";
import { trackingRuleData } from "./rules/data.ts";

/** Put a wrapped link's cleaned destination in its place; leave every other link alone. */
function unwrapLink(link: HTMLAnchorElement): void {
  const unwrappedTarget = unwrapRedirect(link.href, trackingRuleData);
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

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", unwrapEveryLink, { once: true });
} else {
  unwrapEveryLink();
}
