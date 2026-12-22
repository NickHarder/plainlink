/**
 * Takes the pictures the promo videos show, from the real, built extension (`dist/`), in
 * Playwright's Chromium: an invented news story opened from a tracked link, with and without
 * Plainlink (the address each browser ends on is read from the browser, not written here), and
 * the popup on that story's tab before and after "Turn off for" is pressed. Every host resolves to
 * a local server, so nothing reaches the network. `scripts/make-promo-videos.ts` frames them.
 */
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

import { type BrowserContext, chromium, type Page } from "@playwright/test";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const builtExtensionDirectory = path.join(repositoryRoot, "dist");

/** The tracked link the videos open, as a newsletter would send it. */
export const promoTrackedUrl =
  "https://www.harbourgazette.example/2026/12/ferry-returns?utm_source=newsletter&utm_medium=email&utm_campaign=weekend&fbclid=IwAR2xQ&id=42";

/** The link the videos copy clean with the right-click menu: a shop link shared from an app. */
export const promoSharedUrl =
  "https://shop.example/kettle-17l?utm_source=share&utm_medium=social&gclid=Cj0KCQ&colour=sage";

/** The invented news story, the same page whatever its address. */
const storyPageHtml = `<!doctype html><html lang="en"><meta charset="utf-8"><title>The ferry returns</title>
<style>
  body{margin:0;font:18px/1.6 Georgia,serif;color:#1d1d1f;background:#fff}
  header{display:flex;align-items:center;justify-content:space-between;padding:18px 48px;
    border-bottom:1px solid #e5e5e5;font:700 22px system-ui,sans-serif;letter-spacing:.5px}
  header nav{font:500 15px system-ui,sans-serif;color:#666;display:flex;gap:22px}
  article{max-width:760px;margin:34px auto;padding:0 24px}
  .kicker{font:700 13px system-ui,sans-serif;letter-spacing:1.5px;color:#a33b27;text-transform:uppercase}
  h1{font-size:40px;line-height:1.15;margin:8px 0 14px}
  .byline{font:14px system-ui,sans-serif;color:#777;margin-bottom:22px}
  .photo{height:150px;border-radius:8px;background:linear-gradient(160deg,#cfe3ea,#8fb3c2 60%,#5d8799);margin-bottom:22px}
</style>
<header><span>THE HARBOUR GAZETTE</span><nav><span>Local</span><span>Weather</span><span>Sport</span></nav></header>
<article><div class="kicker">Local</div><h1>The ferry returns to the north pier after a winter away</h1>
<div class="byline">By Mara Quill · 4 min read</div><div class="photo"></div>
<p>The little blue ferry was back at the north pier on Saturday morning, its first crossing since the storms.</p></article></html>`;

/** The pictures, as PNG bytes, and the addresses read from the browsers. */
export interface PromoShots {
  /** The story's page, below the address bar (1000x520 CSS pixels, at twice the pixels). */
  readonly storyPage: Buffer;
  /** Where a browser without Plainlink ends up: the tracked link, whole. */
  readonly addressWithoutPlainlink: string;
  /** Where a browser with Plainlink ends up. */
  readonly addressWithPlainlink: string;
  /** The popup on the story's tab, and the same popup once "Turn off for" was pressed. */
  readonly popupOn: Buffer;
  readonly popupOff: Buffer;
  /** The middle of the "Turn off for" button, in the popup picture's CSS pixels. */
  readonly siteSwitchCentre: { readonly x: number; readonly y: number };
  /** The middle of the list of removed names, down the popup picture, in CSS pixels. */
  readonly removedNamesMiddle: number;
  /** The popup's width and height, in CSS pixels. */
  readonly popupSize: { readonly width: number; readonly height: number };
}

/** Opens Chromium with every host on the local story server, with or without Plainlink. */
async function openBrowser(serverPort: number, withExtension: boolean): Promise<BrowserContext> {
  const extensionArguments = withExtension
    ? [
        `--disable-extensions-except=${builtExtensionDirectory}`,
        `--load-extension=${builtExtensionDirectory}`,
      ]
    : [];
  return chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    deviceScaleFactor: 2,
    ignoreHTTPSErrors: true,
    args: [
      ...extensionArguments,
      `--host-resolver-rules=MAP * 127.0.0.1:${serverPort}`,
      "--no-proxy-server",
    ],
  });
}

/** Opens a link as http (the local server speaks no TLS) and returns the address it ends on, as https. */
async function openAndReadAddress(page: Page, link: string): Promise<string> {
  await page.goto(link.replace("https:", "http:"));
  await page.waitForLoadState("load");
  return page.url().replace("http:", "https:");
}

/** Takes every picture the promo videos need. */
export async function takePromoShots(): Promise<PromoShots> {
  const server = http.createServer((_request, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(storyPageHtml);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const serverPort = (server.address() as AddressInfo).port;
  try {
    const plainBrowser = await openBrowser(serverPort, false);
    const plainPage = await plainBrowser.newPage();
    await plainPage.setViewportSize({ width: 1000, height: 520 });
    const addressWithoutPlainlink = await openAndReadAddress(plainPage, promoTrackedUrl);
    const storyPage = await plainPage.screenshot();
    await plainBrowser.close();

    const extensionBrowser = await openBrowser(serverPort, true);
    try {
      const [runningWorker] = extensionBrowser.serviceWorkers();
      const backgroundWorker =
        runningWorker ?? (await extensionBrowser.waitForEvent("serviceworker"));
      const extensionOrigin = `chrome-extension://${new URL(backgroundWorker.url()).host}`;
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      const storyTab = await extensionBrowser.newPage();
      const addressWithPlainlink = await openAndReadAddress(storyTab, promoTrackedUrl);
      const tabId = await backgroundWorker.evaluate(async () => {
        const [newsTab] = await chrome.tabs.query({ url: "*://www.harbourgazette.example/*" });
        return newsTab?.id ?? -1;
      });
      const popup = await extensionBrowser.newPage();
      await popup.setViewportSize({ width: 320, height: 640 });
      await popup.goto(`${extensionOrigin}/popup.html?tab=${tabId}`);
      await popup.getByTestId("cleaned-link-count").waitFor();
      const popupBox = await popup.locator("main").boundingBox();
      const switchBox = await popup.getByTestId("site-switch").boundingBox();
      const namesBox = await popup.locator("ul").first().boundingBox();
      if (popupBox === null || switchBox === null || namesBox === null) {
        throw new Error("promo-shots: the popup has no main, no site switch or no removed names");
      }
      const popupOn = await popup.locator("main").screenshot();
      await popup.getByTestId("site-switch").click();
      await popup.getByTestId("site-off").waitFor();
      await popup.mouse.move(0, 0);
      await popup.waitForTimeout(200);
      const popupOff = await popup.locator("main").screenshot();
      return {
        storyPage,
        addressWithoutPlainlink,
        addressWithPlainlink,
        popupOn,
        popupOff,
        siteSwitchCentre: {
          x: switchBox.x - popupBox.x + switchBox.width / 2,
          y: switchBox.y - popupBox.y + switchBox.height / 2,
        },
        removedNamesMiddle: namesBox.y - popupBox.y + namesBox.height / 2,
        popupSize: { width: popupBox.width, height: popupBox.height },
      };
    } finally {
      await extensionBrowser.close();
    }
  } finally {
    server.close();
  }
}
