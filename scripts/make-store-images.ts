/**
 * Renders the store images from the real, built extension into `store/`: four 1280×800
 * screenshots (the popup after cleaning, Test a link, a link before and after, the welcome page)
 * and the 440×280 promo tile. Each frames a real page of the extension with one line of text.
 * Run after `npm run build`: `npm run store-images` (needs Playwright's Chromium). Offline: every
 * host resolves to a local server.
 */
import { readFile } from "node:fs/promises";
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

/** A page that frames a picture with a headline, for one store image. */
function framePage(
  headline: string,
  pictureDataUrl: string,
  width: number,
  height: number,
): string {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><style>
  html,body{margin:0;width:${width}px;height:${height}px;font-family:system-ui,sans-serif}
  body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;
    background:linear-gradient(160deg,#0b6e4f,#0a4f3a);color:#fff}
  h1{margin:0;font-size:44px;font-weight:650;letter-spacing:-0.5px;text-align:center;max-width:1100px}
  img{max-height:${height - 200}px;max-width:${width - 160}px;border-radius:12px;
    box-shadow:0 18px 50px rgba(0,0,0,.35);background:#fff}
  </style><h1>${headline}</h1><img alt="" src="${pictureDataUrl}"></html>`;
}

/** Capture an element or a page as a PNG data URL. */
async function pictureOf(page: Page, selector?: string): Promise<string> {
  const pngBytes =
    selector === undefined ? await page.screenshot() : await page.locator(selector).screenshot();
  return `data:image/png;base64,${pngBytes.toString("base64")}`;
}

/** Render one framed store image. */
async function writeFramedImage(
  framingPage: Page,
  fileName: string,
  headline: string,
  pictureDataUrl: string,
): Promise<void> {
  await framingPage.setContent(framePage(headline, pictureDataUrl, 1280, 800));
  await framingPage.screenshot({ path: path.join(storeDirectory, fileName) });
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

  const popup = await extensionContext.newPage();
  await popup.setViewportSize({ width: 300, height: 640 });
  await popup.goto(`${extensionOrigin}/popup.html?tab=${tabId}`);
  await popup.getByTestId("cleaned-link-count").waitFor();
  await writeFramedImage(
    framingPage,
    "screenshot-1-popup.png",
    "See exactly what was removed, on every tab",
    await pictureOf(popup, "main"),
  );

  const settingsPage = await extensionContext.newPage();
  await settingsPage.setViewportSize({ width: 700, height: 560 });
  await settingsPage.goto(`${extensionOrigin}/popup.html?page=settings`);
  await settingsPage
    .getByTestId("test-link-input")
    .fill("https://www.amazon.com/Kettle/dp/B08N5WRWNW/ref=sr_1_3?th=1&ref_=ast&utm_source=x");
  await settingsPage.getByTestId("test-link-button").click();
  await writeFramedImage(
    framingPage,
    "screenshot-2-test-a-link.png",
    "Test any link, and keep your own rules",
    await pictureOf(settingsPage),
  );

  const cleanUrl = cleanForSite(exampleTrackedUrl.replace("http:", "https:"), trackingRuleData).url;
  const beforeAfter = await extensionContext.newPage();
  await beforeAfter.setViewportSize({ width: 1000, height: 300 });
  await beforeAfter.setContent(`<!doctype html><html lang="en"><style>
    body{margin:0;padding:32px;font:20px system-ui,sans-serif;background:#fff;color:#1d1d1f}
    p{margin:0 0 6px;color:#5f6368;font-size:16px} code{display:block;padding:14px 16px;
    border-radius:8px;background:#f1f3f4;font-size:18px;word-break:break-all;margin-bottom:20px}
    .after{background:#e6f4ee;color:#0b6e4f}</style>
    <p>Before</p><code>${exampleTrackedUrl.replace("http:", "https:")}</code>
    <p>After, in the address bar</p><code class="after">${cleanUrl}</code></html>`);
  await writeFramedImage(
    framingPage,
    "screenshot-3-before-after.png",
    "Clean links, before the request leaves your browser",
    await pictureOf(beforeAfter),
  );

  const welcomePage = await extensionContext.newPage();
  await welcomePage.setViewportSize({ width: 700, height: 600 });
  await welcomePage.goto(`${extensionOrigin}/welcome.html`);
  await writeFramedImage(
    framingPage,
    "screenshot-4-welcome.png",
    "Nothing leaves your device: no account, no analytics",
    await pictureOf(welcomePage),
  );

  const iconBytes = await readFile(path.join(repositoryRoot, "src/icons/icon-128.png"));
  await framingPage.setViewportSize({ width: 440, height: 280 });
  await framingPage.setContent(`<!doctype html><html lang="en"><style>
    html,body{margin:0;width:440px;height:280px;font-family:system-ui,sans-serif}
    body{display:flex;align-items:center;gap:22px;padding:0 34px;box-sizing:border-box;
      background:linear-gradient(160deg,#0b6e4f,#0a4f3a);color:#fff}
    h1{margin:0 0 6px;font-size:34px} p{margin:0;font-size:17px;line-height:1.35;opacity:.92}
    </style><img alt="" width="96" height="96" src="data:image/png;base64,${iconBytes.toString("base64")}">
    <div><h1>Link Cleaner</h1><p>Tracking removed from every link. Nothing leaves your device.</p></div></html>`);
  await framingPage.screenshot({ path: path.join(storeDirectory, "promo-tile-440x280.png") });
} finally {
  await extensionContext.close();
  server.close();
}
console.log("store-images: 4 screenshots and the promo tile written to store/");
