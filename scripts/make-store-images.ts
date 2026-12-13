/**
 * Renders the store images from the real, built extension into `store/`: five 1280×800
 * screenshots (the popup after cleaning, a link before and after, turning a site off when it
 * breaks, Test a link, the welcome page) and the 440×280 promo tile. Each frames a real page of
 * the extension, captured at twice its size so its text reads in the store, beside a one-line
 * headline and two short lines. Run after `npm run build`: `npm run store-images` (needs
 * Playwright's Chromium). Offline: every host resolves to a local server.
 */
import { readFile, rm } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

import { chromium, type Page } from "@playwright/test";

import { cleanForSite } from "../src/core/clean-url.ts";
import { trackingRuleData } from "../src/rules/data.ts";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const builtExtensionDirectory = path.join(repositoryRoot, "dist");
const storeDirectory = path.join(repositoryRoot, "store");

/** A tracked link shown before and after, and opened before the popup is captured. */
const exampleTrackedUrl =
  "http://www.news.example/2026/11/story?utm_source=newsletter&utm_medium=email&fbclid=IwAR0x&id=42";

/** The frame's colours: a deeper, livelier green than the icon's, so the icon stands out on it. */
const frameStyle = `
  html,body{margin:0;font-family:system-ui,sans-serif}
  body{box-sizing:border-box;background:linear-gradient(150deg,#0e8a63,#073d2d);color:#fff}
  h1{margin:0;font-size:46px;line-height:1.15;font-weight:700;letter-spacing:-0.5px;text-wrap:balance}
  p{margin:18px 0 0;font-size:24px;line-height:1.4;opacity:.92}
  img{display:block;border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.28);
    outline:1px solid rgba(255,255,255,.12)}`;

/**
 * A 1280×800 store image: the headline and two short lines on the left, the picture on the right,
 * both centred on the same line so every image in the gallery has the same rhythm.
 */
function framePage(headline: string, subLines: readonly string[], pictureDataUrl: string): string {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><style>${frameStyle}
  body{width:1280px;height:800px;display:grid;grid-template-columns:440px 1fr;gap:56px;
    align-items:center;padding:0 72px}
  .picture{display:flex;justify-content:center}
  img{max-width:640px;max-height:680px}
  </style><div><h1>${headline}</h1>${subLines.map((line) => `<p>${line}</p>`).join("")}</div>
  <div class="picture"><img alt="" src="${pictureDataUrl}"></div></html>`;
}

/** Capture a page, or the part from its top to the bottom of one element, as a PNG data URL. */
async function pictureOf(page: Page, lastSelector?: string): Promise<string> {
  const lastBox =
    lastSelector === undefined ? null : await page.locator(lastSelector).boundingBox();
  const pngBytes =
    lastBox === null
      ? await page.screenshot({ fullPage: true })
      : await page.screenshot({
          clip: {
            x: 0,
            y: 0,
            width: page.viewportSize()?.width ?? 640,
            height: lastBox.y + lastBox.height + 12,
          },
        });
  return `data:image/png;base64,${pngBytes.toString("base64")}`;
}

/** Render one framed store image. */
async function writeFramedImage(
  framingPage: Page,
  fileName: string,
  headline: string,
  subLines: readonly string[],
  pictureDataUrl: string,
): Promise<void> {
  await framingPage.setContent(framePage(headline, subLines, pictureDataUrl));
  // The store asks for exactly 1280×800: one CSS pixel per image pixel, though the pictures
  // inside were captured at twice their size.
  await framingPage.screenshot({ path: path.join(storeDirectory, fileName), scale: "css" });
}

/** An address bar, drawn to show what a link looks like before and after Plainlink. */
function addressBarsPage(trackedUrl: string, cleanUrl: string): string {
  const bar = (label: string, address: string, isClean: boolean): string => `
    <div class="label">${label}</div>
    <div class="bar ${isClean ? "clean" : "tracked"}"><span class="lock">🔒</span>${address}</div>`;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><style>
    body{margin:0;padding:28px;width:560px;font:18px system-ui,sans-serif;background:#fff;color:#1d1d1f}
    .label{margin:0 0 8px;color:#5f6368;font-size:15px;font-weight:600}
    .bar{margin-bottom:22px;padding:12px 18px;
      border-radius:22px;background:#f1f3f4;font:16px/1.4 ui-monospace,monospace;word-break:break-all}
    .tracked{color:#5f6368} .tracked mark{background:#fde7e9;color:#b3261e;text-decoration:line-through}
    .clean{background:#e6f4ee;color:#0b6e4f;font-weight:600;margin-bottom:0}
    .lock{margin-right:10px;font-size:13px}</style>
    ${bar("Before", trackedUrl.replace(/(\?.*)$/, "<mark>$1</mark>"), false)}
    ${bar("After, in your address bar", cleanUrl, true)}</html>`;
}

const server = http.createServer((_request, response) => {
  response.setHeader("content-type", "text/html");
  response.end("<title>A news story</title><h1>A news story</h1>");
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const serverPort = (server.address() as AddressInfo).port;
const extensionContext = await chromium.launchPersistentContext("", {
  channel: "chromium",
  headless: true,
  deviceScaleFactor: 2,
  args: [
    `--disable-extensions-except=${builtExtensionDirectory}`,
    `--load-extension=${builtExtensionDirectory}`,
    `--host-resolver-rules=MAP * 127.0.0.1:${serverPort}`,
    "--no-proxy-server",
  ],
});
try {
  const [runningWorker] = extensionContext.serviceWorkers();
  const backgroundWorker = runningWorker ?? (await extensionContext.waitForEvent("serviceworker"));
  const extensionOrigin = `chrome-extension://${new URL(backgroundWorker.url()).host}`;
  await new Promise((resolve) => setTimeout(resolve, 1_000));
  const newsPage = await extensionContext.newPage();
  await newsPage.goto(exampleTrackedUrl);
  await newsPage.goto("http://www.news.example/other?utm_source=share&gclid=Cj0K");
  const tabId = await backgroundWorker.evaluate(async () => {
    const [newsTab] = await chrome.tabs.query({ url: "*://www.news.example/*" });
    return newsTab?.id ?? -1;
  });
  const framingPage = await extensionContext.newPage();
  await framingPage.setViewportSize({ width: 1280, height: 800 });
  const popupUrl = `${extensionOrigin}/popup.html?tab=${tabId}`;

  const popup = await extensionContext.newPage();
  await popup.setViewportSize({ width: 300, height: 400 });
  await popup.goto(popupUrl);
  await popup.getByTestId("cleaned-link-count").waitFor();
  await writeFramedImage(
    framingPage,
    "screenshot-1-popup.png",
    "See what was removed from this page",
    ["Plainlink lists every tracking tag it took out.", "One click copies the clean link."],
    await pictureOf(popup),
  );

  const cleanUrl = cleanForSite(exampleTrackedUrl.replace("http:", "https:"), trackingRuleData).url;
  const beforeAfter = await extensionContext.newPage();
  await beforeAfter.setViewportSize({ width: 616, height: 300 });
  await beforeAfter.setContent(
    addressBarsPage(exampleTrackedUrl.replace("http:", "https:"), cleanUrl),
  );
  await beforeAfter.setViewportSize({ width: 616, height: 10 });
  await writeFramedImage(
    framingPage,
    "screenshot-2-before-after.png",
    "Clean links, before the page even loads",
    ["The tracking tags never reach the site.", "Links you share are clean too."],
    await pictureOf(beforeAfter),
  );

  await popup.getByTestId("site-switch").click();
  await popup.getByTestId("reload-page").waitFor();
  await writeFramedImage(
    framingPage,
    "screenshot-3-site-broke.png",
    "A site broke? Turn Plainlink off for it",
    ["One click, one reload.", "Or keep just the one tag the site needs."],
    await pictureOf(popup),
  );
  await popup.getByTestId("site-switch").click();

  const settingsPage = await extensionContext.newPage();
  await settingsPage.setViewportSize({ width: 640, height: 600 });
  await settingsPage.goto(`${extensionOrigin}/popup.html?page=settings`);
  // Only Test a link is shown: the page from its top, with the sections above it out of view.
  await settingsPage.addStyleTag({
    content: "main > section:not(:has([data-testid='test-link-input'])){display:none}",
  });
  await settingsPage
    .getByTestId("test-link-input")
    .fill("https://www.amazon.com/Kettle/dp/B08N5WRWNW/ref=sr_1_3?th=1&utm_source=x&fbclid=abc");
  await settingsPage.getByTestId("test-link-input").press("Enter");
  await settingsPage.getByTestId("test-link-result").waitFor();
  await writeFramedImage(
    framingPage,
    "screenshot-4-test-a-link.png",
    "Test any link",
    ["See the clean link and exactly what changed.", "Add tags of your own to remove."],
    await pictureOf(settingsPage, "[data-testid='test-link-steps']"),
  );

  const welcomePage = await extensionContext.newPage();
  await welcomePage.setViewportSize({ width: 640, height: 400 });
  await welcomePage.goto(`${extensionOrigin}/welcome.html`);
  await writeFramedImage(
    framingPage,
    "screenshot-5-private.png",
    "Nothing leaves your device",
    ["No account, no analytics, no remote rules.", "The source is open for anyone to check."],
    await pictureOf(welcomePage, "[data-testid='pin-step']"),
  );

  const iconBytes = await readFile(path.join(repositoryRoot, "src/icons/icon-128.png"));
  await framingPage.setViewportSize({ width: 440, height: 280 });
  await framingPage.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><style>
    ${frameStyle}
    body{width:440px;height:280px;display:flex;align-items:center;gap:24px;padding:0 32px}
    .card{flex:none;display:grid;place-items:center;width:112px;height:112px;border-radius:26px;
      background:#fff;box-shadow:0 10px 26px rgba(0,0,0,.25)}
    h1{font-size:40px} p{margin-top:8px;font-size:20px;line-height:1.3}
    </style><div class="card"><img alt="" width="88" height="88" style="box-shadow:none;outline:none;border-radius:20px"
      src="data:image/png;base64,${iconBytes.toString("base64")}"></div>
    <div><h1>Plainlink</h1><p>Tracking tags, gone from your links.</p></div></html>`);
  await framingPage.screenshot({
    path: path.join(storeDirectory, "promo-tile-440x280.png"),
    scale: "css",
  });
} finally {
  await extensionContext.close();
  server.close();
}
// The earlier set's names, replaced by the images above.
for (const replacedImage of [
  "screenshot-2-test-a-link.png",
  "screenshot-3-before-after.png",
  "screenshot-4-welcome.png",
]) {
  await rm(path.join(storeDirectory, replacedImage), { force: true });
}
console.log("store-images: 5 screenshots and the promo tile written to store/");
