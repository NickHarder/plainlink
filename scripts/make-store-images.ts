/**
 * Renders the store images from the real, built extension into `store/`, in the family's shared
 * frames (`scripts/store-frames.ts`, the same file in Plot Armor and No Sale) and in the brand
 * guide's order: (1) the effect, an invented news page opened from a tracked link, its address
 * bar clean and the top of the popup, close up; (2) the link before and after; (3) a review's paid
 * links and the popup's box on who pays, close up; (4)
 * control, the settings page's Test a link and sites turned off; (5) privacy, the closing line over
 * three facts. Then the 440x280 small tile and the 1400x560 marquee tile, name and icon only.
 * Run after `npm run build`: `npm run store-images` (needs Playwright's Chromium). Offline: every
 * host resolves to a local server that serves `store/demo-story.html`.
 */
import { readFile, writeFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

import { chromium, type Locator, type Page } from "@playwright/test";

import { cleanForSite } from "../src/core/clean-url.ts";
import { trackingRuleData } from "../src/rules/data.ts";
import {
  cardPicture,
  croppedPicture,
  type FamilyMember,
  familyClosingLine,
  familyColors,
  familyFontFaceCss,
  marqueeTilePage,
  marqueeTileSizeInPixels,
  pictureAreaHeightInPixels,
  privacyFactsPicture,
  screenshotPage,
  screenshotSizeInPixels,
  smallTilePage,
  smallTileSizeInPixels,
} from "./store-frames.ts";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const builtExtensionDirectory = path.join(repositoryRoot, "dist");
const storeDirectory = path.join(repositoryRoot, "store");

/** A tracked link shown before and after, and opened before the popup is captured. */
const exampleTrackedUrl =
  "http://www.news.example/2026/11/story?utm_source=newsletter&utm_medium=email&fbclid=IwAR0x&id=42";

/** Plainlink's deep accent, mint highlight and soft green, as in `src/icons/icon.svg`. */
const accentColor = "#0b6e4f";
const softAccentColor = "#e3f1ea";

/** Pictures of the extension are taken at twice their size, so they stay sharp when framed. */
const pictureScaleFactor = 2;

/** The popup's width in CSS pixels (src/popup/popup.css). */
const popupWidthInPixels = 320;

/** The monospace stack the brand guide gives for links in screenshots. */
const monospaceStack = "ui-monospace,'SF Mono',Menlo,'DejaVu Sans Mono',monospace";

/** Read a file of the repository as a data URL. */
async function dataUrlOfFile(relativePath: string, mimeType: string): Promise<string> {
  const fileBytes = await readFile(path.join(repositoryRoot, relativePath));
  return `data:${mimeType};base64,${fileBytes.toString("base64")}`;
}

/** Capture an element or a page as a PNG data URL. */
async function pictureOf(page: Page, selector?: string): Promise<string> {
  const pngBytes =
    selector === undefined ? await page.screenshot() : await page.locator(selector).screenshot();
  return `data:image/png;base64,${pngBytes.toString("base64")}`;
}

/** Escape text for HTML. */
function escapedHtml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/**
 * The tracked link with each removed pair struck through, and the clean link under it: the
 * before-and-after picture, also the marquee's. A long address breaks only before an "&" or the
 * "?", so no name is cut in two.
 */
function linksBeforeAfterHtml(
  cleanedUrl: string,
  widthInPixels: number,
  linkSizeInPixels: number,
): string {
  const trackedUrl = new URL(exampleTrackedUrl.replace("http:", "https:"));
  const keptNames = new Set(new URL(cleanedUrl).searchParams.keys());
  const queryParts = [...trackedUrl.searchParams.entries()].map(([name, value], pairIndex) => {
    const pair = escapedHtml(`${name}=${value}`);
    const pairMarkup = keptNames.has(name) ? pair : `<s>${pair}</s>`;
    return `<wbr><span style="white-space:nowrap">${pairIndex === 0 ? "?" : "&amp;"}${pairMarkup}</span>`;
  });
  const trackedUrlMarkup = `${trackedUrl.origin}${trackedUrl.pathname}${queryParts.join("")}`;
  const labelStyle = `font-size:${Math.max(17, Math.round(linkSizeInPixels * 0.6))}px;font-weight:600;letter-spacing:.6px;text-transform:uppercase;color:${familyColors.muted}`;
  const codeStyle = `display:block;padding:20px 24px;border-radius:12px;font:500 ${linkSizeInPixels}px/1.45 ${monospaceStack}`;
  return `<div style="width:${widthInPixels}px;display:flex;flex-direction:column;gap:12px">
    <div style="${labelStyle}">The link you were sent</div>
    <code class="card" style="${codeStyle};color:${familyColors.muted}">${trackedUrlMarkup}</code>
    <div style="font-size:32px;line-height:1;text-align:center;color:${accentColor}" aria-hidden="true">↓</div>
    <div style="${labelStyle}">The link you open</div>
    <code class="card" style="${codeStyle};background:${softAccentColor};color:${accentColor};font-weight:700">${escapedHtml(cleanedUrl)}</code>
  </div>
  <style>s{color:#b3261e;text-decoration-thickness:2px}</style>`;
}

/** The width of the browser window in the first screenshot, and how much its popup is enlarged. */
const windowWidthInPixels = 1120;
const popupEnlargement = 1.55;

/** A part of a page or a popup, in CSS pixels. */
interface PageRegion {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Measure an element that must be there. */
async function regionOf(element: Locator): Promise<PageRegion> {
  const boundingBox = await element.boundingBox();
  if (boundingBox === null) {
    throw new Error("store-images: an element to frame is not on the page");
  }
  return boundingBox;
}

/**
 * A browser window drawn around a page, close up: the address bar holding the clean address,
 * Plainlink's button at its end, and under the button the top of the popup, as far as the last
 * removed name.
 */
function browserWindowHtml(
  addressText: string,
  pagePictureDataUrl: string,
  popupPartHtml: string,
  iconDataUrl: string,
): string {
  return `<div class="card" style="position:relative;width:${windowWidthInPixels}px;height:560px;overflow:hidden">
    <div style="position:relative;z-index:1;display:flex;align-items:center;gap:18px;padding:14px 20px;background:#eef0f3;border-bottom:1px solid #dadce0">
      <span style="flex:1;padding:12px 24px;border-radius:999px;background:#fff;font:600 28px/1.2 ${monospaceStack};color:${accentColor}">${escapedHtml(addressText)}</span>
      <img alt="" src="${iconDataUrl}" style="width:54px;height:54px;margin:-3px">
    </div>
    <img alt="" src="${pagePictureDataUrl}" style="display:block;width:${windowWidthInPixels}px">
    <div style="position:absolute;top:98px;right:16px">${popupPartHtml}</div>
  </div>`;
}

// The review page for Paid Link's picture is served under /best-kettles; every other path is the story.
const server = http.createServer((request, response) => {
  const pageFile = (request.url ?? "").startsWith("/best-kettles")
    ? "demo-review.html"
    : "demo-story.html";
  void readFile(path.join(storeDirectory, pageFile), "utf8").then((storyHtml) => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(storyHtml);
  });
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const serverPort = (server.address() as AddressInfo).port;
const extensionContext = await chromium.launchPersistentContext("", {
  channel: "chromium",
  headless: true,
  deviceScaleFactor: pictureScaleFactor,
  args: [
    `--disable-extensions-except=${builtExtensionDirectory}`,
    `--load-extension=${builtExtensionDirectory}`,
    `--host-resolver-rules=MAP * 127.0.0.1:${serverPort}`,
    "--no-proxy-server",
  ],
});
const framingBrowser = await chromium.launch({ channel: "chromium" });
try {
  const [runningWorker] = extensionContext.serviceWorkers();
  const backgroundWorker = runningWorker ?? (await extensionContext.waitForEvent("serviceworker"));
  const extensionOrigin = `chrome-extension://${new URL(backgroundWorker.url()).host}`;
  await new Promise((resolve) => setTimeout(resolve, 1_000));
  const newsPage = await extensionContext.newPage();
  await newsPage.setViewportSize({ width: 1060, height: 560 });
  await newsPage.goto("http://www.news.example/other?utm_source=share&gclid=Cj0K");
  await newsPage.goto(exampleTrackedUrl);
  const tabId = await backgroundWorker.evaluate(async () => {
    const [newsTab] = await chrome.tabs.query({ url: "*://www.news.example/*" });
    return newsTab?.id ?? -1;
  });
  const storyPicture = await pictureOf(newsPage);
  const shownAddress = new URL(newsPage.url());
  const addressBarText = `${shownAddress.host}${shownAddress.pathname}${shownAddress.search}`;

  const popup = await extensionContext.newPage();
  await popup.setViewportSize({ width: popupWidthInPixels, height: 640 });
  await popup.goto(`${extensionOrigin}/popup.html?tab=${tabId}`);
  await popup.getByTestId("cleaned-link-count").waitFor();
  const popupPicture = await pictureOf(popup, "main");
  const popupMain = await regionOf(popup.locator("main"));
  const removedNames = await regionOf(popup.locator("ul").first());

  // Paid Link: a review whose commission links carry the Paid mark, and the popup saying who pays.
  const reviewPage = await extensionContext.newPage();
  await reviewPage.setViewportSize({ width: 1060, height: 470 });
  await reviewPage.goto("http://www.reviews.example/best-kettles?utm_source=newsletter");
  await reviewPage.locator("plainlink-paid-mark").nth(2).waitFor();
  const reviewTabId = await backgroundWorker.evaluate(async () => {
    const [reviewTab] = await chrome.tabs.query({ url: "*://www.reviews.example/*" });
    return reviewTab?.id ?? -1;
  });
  const reviewPicture = await pictureOf(reviewPage);
  const firstPick = await regionOf(reviewPage.locator("h2").first());
  const lastPaidMark = await regionOf(reviewPage.locator("plainlink-paid-mark").nth(2));
  const reviewPopup = await extensionContext.newPage();
  await reviewPopup.setViewportSize({ width: popupWidthInPixels, height: 640 });
  await reviewPopup.goto(`${extensionOrigin}/popup.html?tab=${reviewTabId}`);
  await reviewPopup.getByTestId("paid-links").waitFor();
  const paidLinksPicture = await pictureOf(reviewPopup, '[data-testid="paid-links"]');
  const paidLinksBox = await regionOf(reviewPopup.getByTestId("paid-links"));

  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({
      siteSettings: {
        disabledHosts: ["bank.example"],
        keptParameters: { "tickets.example": ["utm_campaign"] },
        customParameters: [],
      },
    });
  });
  const settingsPage = await extensionContext.newPage();
  await settingsPage.setViewportSize({ width: 600, height: 400 });
  await settingsPage.goto(`${extensionOrigin}/popup.html?page=settings`);
  await settingsPage
    .getByTestId("test-link-input")
    .fill("https://www.amazon.com/Kettle/dp/B08N5WRWNW/ref=sr_1_3?th=1&ref_=ast&utm_source=x");
  await settingsPage.getByTestId("test-link-button").click();
  // The picture starts at the card that holds "Test a link", the part this screenshot is about.
  await settingsPage.evaluate(() => {
    const testLinkCard = document
      .querySelector('[data-testid="test-link-input"]')
      ?.closest("section");
    window.scrollTo(0, (testLinkCard?.getBoundingClientRect().top ?? 0) + window.scrollY - 16);
  });
  await settingsPage.mouse.move(0, 0);
  const settingsPicture = await pictureOf(settingsPage);

  const iconDataUrl = await dataUrlOfFile("src/icons/icon.svg", "image/svg+xml");
  const plainlink: FamilyMember = { name: "Plainlink", deepAccent: accentColor, iconDataUrl };
  const fontFaceCss = familyFontFaceCss(repositoryRoot);
  const cleanUrl = cleanForSite(exampleTrackedUrl.replace("http:", "https:"), trackingRuleData).url;

  const framingPage = await framingBrowser.newPage({ deviceScaleFactor: 1 });
  /** Draw one frame at a size and write it into `store/`. */
  const writeFrame = async (
    fileName: string,
    size: { readonly width: number; readonly height: number },
    pageHtml: string,
  ): Promise<void> => {
    await framingPage.setViewportSize(size);
    await framingPage.setContent(pageHtml);
    await framingPage.evaluate(() => document.fonts.ready);
    await writeFile(path.join(storeDirectory, fileName), await framingPage.screenshot());
  };

  await writeFrame(
    "screenshot-1-effect.png",
    screenshotSizeInPixels,
    screenshotPage(
      fontFaceCss,
      "Open the link. Leave the tracker.",
      null,
      browserWindowHtml(
        addressBarText,
        storyPicture,
        croppedPicture(
          popupPicture,
          popupWidthInPixels,
          {
            x: 0,
            y: 0,
            width: popupWidthInPixels,
            height: removedNames.y - popupMain.y + removedNames.height + 4,
          },
          popupEnlargement,
        ),
        iconDataUrl,
      ),
    ),
  );
  await writeFrame(
    "screenshot-2-before-after.png",
    screenshotSizeInPixels,
    screenshotPage(
      fontFaceCss,
      "Your links stop talking about you.",
      "utm_source, fbclid, gclid and more, gone from the address bar.",
      linksBeforeAfterHtml(cleanUrl, 1100, 36),
    ),
  );
  await writeFrame(
    "screenshot-3-popup.png",
    screenshotSizeInPixels,
    screenshotPage(
      fontFaceCss,
      "See who gets paid for a pick.",
      "Links that earn the writer a commission get a small Paid mark.",
      `<div style="display:grid;justify-items:center;gap:26px">
        ${croppedPicture(
          reviewPicture,
          1060,
          {
            x: firstPick.x - 24,
            y: firstPick.y - 14,
            width: 640,
            height: lastPaidMark.y + lastPaidMark.height + 16 - firstPick.y + 14,
          },
          1.5,
        )}
        <img alt="" class="card" src="${paidLinksPicture}" style="width:${paidLinksBox.width * 2}px;border-radius:16px">
      </div>`,
    ),
  );
  await writeFrame(
    "screenshot-4-control.png",
    screenshotSizeInPixels,
    screenshotPage(
      fontFaceCss,
      "Test any link. Turn off any site.",
      "Keep the one parameter a site needs, or add your own.",
      cardPicture(settingsPicture, 1000, pictureAreaHeightInPixels.withSubline),
    ),
  );
  await writeFrame(
    "screenshot-5-privacy.png",
    screenshotSizeInPixels,
    screenshotPage(
      fontFaceCss,
      familyClosingLine,
      null,
      privacyFactsPicture(plainlink, [
        "No account.",
        "No analytics.",
        "No server to send anything to.",
        "Turn it off on any site.",
      ]),
    ),
  );
  await writeFrame(
    "promo-tile-440x280.png",
    smallTileSizeInPixels,
    smallTilePage(fontFaceCss, plainlink),
  );
  await writeFrame(
    "marquee-tile-1400x560.png",
    marqueeTileSizeInPixels,
    marqueeTilePage(
      fontFaceCss,
      plainlink,
      `<div style="background:#fff;padding:30px 34px;border-radius:24px;box-shadow:0 24px 60px rgba(0,0,0,.28)">${linksBeforeAfterHtml(cleanUrl, 680, 23)}</div>`,
    ),
  );
} finally {
  await framingBrowser.close();
  await extensionContext.close();
  server.close();
}
console.log("store-images: 5 screenshots, the promo tile and the marquee tile written to store/");
