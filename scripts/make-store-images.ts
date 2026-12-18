/**
 * Renders the store images from the real, built extension into `store/`: five 1280×800
 * screenshots (the popup after cleaning, Test a link, a link before and after, the welcome page,
 * the privacy promise), the 440×280 promo tile and the 1400×560 marquee tile. Each of the first
 * four frames a real page of the extension with one line of text; the marquee shows a real link
 * before and after cleaning. The look is the family's brand guide, shared with Plot Armor and
 * No Sale: cream paper, dark ink for words, Inter, and Plainlink's green as the accent.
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

/** The family's paper and ink, and Plainlink's green, as in `src/icons/icon.svg`. */
const paperColor = "#f5f1e8";
const inkColor = "#1f2430";
const accentColor = "#0b6e4f";

/** The family's typeface first, then the system's. */
const fontStack = "Inter, system-ui, sans-serif";

/** The family's closing line, the same on every extension's listing. */
const closingLine = "Nothing leaves your browser.";

/** The height of the accent band along the foot of the promo tiles, in pixels. */
const accentBandHeightInPixels = 10;

/** A page that frames a picture with a headline, for one store image. */
function framePage(
  headline: string,
  pictureDataUrl: string,
  width: number,
  height: number,
): string {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><style>
  html,body{margin:0;width:${width}px;height:${height}px;font-family:${fontStack}}
  body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:32px;
    background:${paperColor};color:${inkColor}}
  h1{margin:0;font-size:40px;font-weight:750;letter-spacing:-0.5px;text-align:center;max-width:1100px}
  img{max-height:${height - 200}px;max-width:${width - 160}px;border-radius:14px;
    box-shadow:0 18px 50px rgba(60,50,30,.18);background:#fff}
  </style><h1>${headline}</h1><img alt="" src="${pictureDataUrl}"></html>`;
}

/**
 * The 1400×560 marquee tile: the icon, the name and the promise on the left; on the right, the
 * example link as it arrived, its tracking parameters struck through, and as Plainlink leaves it.
 *
 * @param iconDataUrl - The icon's drawing, as an SVG data URL.
 * @param cleanedUrl - The example link after cleaning, from the extension's own rules.
 * @returns The page to capture.
 */
function marqueePage(iconDataUrl: string, cleanedUrl: string): string {
  const trackedUrl = new URL(exampleTrackedUrl.replace("http:", "https:"));
  const keptNames = new Set(new URL(cleanedUrl).searchParams.keys());
  const queryParts = [...trackedUrl.searchParams.entries()].map(([name, value]) => {
    const pair = `${name}=${value}`;
    return keptNames.has(name) ? `<span>${pair}</span>` : `<s>${pair}</s>`;
  });
  const trackedUrlMarkup = `${trackedUrl.origin}${trackedUrl.pathname}?${queryParts.join("&amp;")}`;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><style>
  html,body{margin:0;width:1400px;height:560px;font-family:${fontStack}}
  body{display:flex;align-items:center;gap:72px;padding:0 88px;box-sizing:border-box;
    background:${paperColor};color:${inkColor};
    border-bottom:${accentBandHeightInPixels}px solid ${accentColor}}
  .brand{flex:0 0 430px} .brand img{display:block;margin:0 0 18px -21px}
  h1{margin:0 0 14px;font-size:68px;font-weight:800;letter-spacing:-1.5px}
  .brand p{margin:0;font-size:26px;font-weight:500;line-height:1.4}
  .links{flex:1;display:flex;flex-direction:column;gap:14px}
  .label{font-size:18px;font-weight:600;letter-spacing:.4px;text-transform:uppercase;opacity:.6}
  code{display:block;padding:20px 24px;border-radius:14px;font-size:24px;line-height:1.4;
    word-break:break-all;box-shadow:0 18px 50px rgba(60,50,30,.16)}
  .before{background:#fff;color:#5f6368} .before s{color:#c5221f;text-decoration-thickness:2px}
  .after{background:#e6f4ee;color:${accentColor};font-weight:600;margin-bottom:0}
  .arrow{font-size:34px;line-height:1;text-align:center;color:${accentColor};margin:4px 0}
  </style>
  <div class="brand"><img alt="" width="170" height="170" src="${iconDataUrl}">
    <h1>Plainlink</h1><p>Tracking removed from every link, before it loads. ${closingLine}</p></div>
  <div class="links"><div class="label">The link you were sent</div><code class="before">${trackedUrlMarkup}</code>
    <div class="arrow" aria-hidden="true">↓</div>
    <div class="label">The link you open</div><code class="after">${cleanedUrl}</code></div></html>`;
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
    "Works on its own, from the moment you install it",
    await pictureOf(welcomePage),
  );

  const iconSvgText = await readFile(path.join(repositoryRoot, "src/icons/icon.svg"), "utf8");
  const iconDataUrl = `data:image/svg+xml;base64,${Buffer.from(iconSvgText).toString("base64")}`;

  await framingPage.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><style>
    html,body{margin:0;width:1280px;height:800px;font-family:${fontStack}}
    body{display:flex;flex-direction:column;align-items:center;justify-content:center;
      background:${paperColor};color:${inkColor};text-align:center}
    h1{margin:28px 0 22px;font-size:60px;font-weight:800;letter-spacing:-1px}
    p{margin:0;max-width:760px;font-size:23px;font-weight:500;line-height:1.5;opacity:.8}
    </style><img alt="" width="160" height="160" src="${iconDataUrl}">
    <h1>${closingLine}</h1>
    <p>No account, no analytics, no server. Plainlink cleans each link inside your browser and
      keeps your settings and its counts on your computer.</p></html>`);
  await framingPage.screenshot({ path: path.join(storeDirectory, "screenshot-5-privacy.png") });

  await framingPage.setViewportSize({ width: 440, height: 280 });
  await framingPage.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><style>
    html,body{margin:0;width:440px;height:280px;font-family:${fontStack}}
    body{display:flex;align-items:center;gap:18px;padding:0 30px 0 18px;box-sizing:border-box;
      background:${paperColor};color:${inkColor};border-bottom:6px solid ${accentColor}}
    h1{margin:0 0 6px;font-size:36px;font-weight:800;letter-spacing:-0.5px}
    p{margin:0;font-size:17px;font-weight:500;line-height:1.4}
    </style><img alt="" width="128" height="128" src="${iconDataUrl}">
    <div><h1>Plainlink</h1><p>Tracking removed from every link. ${closingLine}</p></div></html>`);
  await framingPage.screenshot({ path: path.join(storeDirectory, "promo-tile-440x280.png") });

  await framingPage.setViewportSize({ width: 1400, height: 560 });
  await framingPage.setContent(marqueePage(iconDataUrl, cleanUrl));
  await framingPage.screenshot({ path: path.join(storeDirectory, "marquee-tile-1400x560.png") });
} finally {
  await extensionContext.close();
  server.close();
}
console.log("store-images: 5 screenshots, the promo tile and the marquee tile written to store/");
