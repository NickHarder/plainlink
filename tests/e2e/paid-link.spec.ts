/**
 * Paid Link in Chromium: a "best of" page gets a Paid mark after each commission link, links the
 * page adds later get one too, the commission stays in the link, the marks go when Plainlink is
 * paused or the marks are turned off, and the popup says how many paid links the page holds.
 */
import AxeBuilder from "@axe-core/playwright";
import type { BrowserContext, Page, Worker } from "@playwright/test";

import { expect, extensionIdOf, tabIdShowing, test } from "./extension-fixture.ts";

const amazonLink = "https://www.amazon.com/dp/B0ABCDEFGH?tag=bestpicks-20";
const skimlinksLink = `https://go.skimresources.com/?id=1X2&url=${encodeURIComponent("https://shop.example/kettle")}`;

/** A review page: two commission links, one the page labels sponsored, and four that are not paid. */
const bestOfPage = `<!doctype html><html lang="en"><title>The best kettles</title>
<main>
<h1>The best kettles of the year</h1>
<ol>
  <li><a id="amazon" href="${amazonLink}">Buy the Fellow Stagg at Amazon</a></li>
  <li><a id="skimlinks" href="${skimlinksLink}">Check price at Kettle Shop</a></li>
  <li><a id="sponsored" rel="sponsored nofollow" href="https://brand.example/kettle">Brand's own store</a></li>
  <li><a id="plain" href="https://maker.example/kettle">The maker's page</a></li>
  <li><a id="own-site" href="https://reviews.example/kettles/runner-up">Our runner-up</a></li>
  <li><a id="image-only" href="https://amzn.to/3xYzAbC"><img alt="Fellow Stagg kettle" width="20" height="20" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></a></li>
</ol>
</main>`;

/** Open the review page in a new tab. */
async function openBestOfPage(extensionContext: BrowserContext): Promise<Page> {
  const page = await extensionContext.newPage();
  await page.route("https://reviews.example/**", (route) =>
    route.fulfill({ contentType: "text/html", body: bestOfPage }),
  );
  await page.goto("https://reviews.example/kettles");
  await page.bringToFront();
  return page;
}

/** The marks right after each link: the link's id, and the program its mark names. */
async function marksByLink(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const marks: Record<string, string> = {};
    for (const mark of document.querySelectorAll("plainlink-paid-mark")) {
      const link = mark.previousElementSibling;
      marks[link?.id ?? "?"] = (mark as HTMLElement).dataset.program ?? "";
    }
    return marks;
  });
}

/** Set the preferences as the popup would. */
async function setPreferences(
  backgroundWorker: Worker,
  preferences: { isPaused: boolean; marksPaidLinks: boolean },
): Promise<void> {
  await backgroundWorker.evaluate(async (storedPreferences) => {
    await chrome.storage.local.set({
      preferences: { ...storedPreferences, showsCountOnButton: false },
    });
  }, preferences);
}

test.afterEach(async ({ backgroundWorker }) => {
  await setPreferences(backgroundWorker, { isPaused: false, marksPaidLinks: true });
});

test("[paid-link] marks each commission link on a review page, and only those", async ({
  extensionContext,
}) => {
  const page = await openBestOfPage(extensionContext);
  await expect
    .poll(() => marksByLink(page))
    .toEqual({
      amazon: "Amazon Associates",
      skimlinks: "Skimlinks",
      sponsored: "Marked sponsored by this site",
    });
  const amazonMark = page.locator("#amazon + plainlink-paid-mark");
  await expect(amazonMark.locator(".pill")).toHaveAttribute(
    "title",
    "The writer earns a commission if you buy through this link (Amazon Associates).",
  );
  await expect(amazonMark).toHaveAccessibleName("");
  await expect(amazonMark.locator(".spoken")).toHaveText("Paid link, Amazon Associates");
  // The commission is never taken out: pressing the link leaves its tag.
  await page.locator("#amazon").dispatchEvent("mousedown");
  await expect(page.locator("#amazon")).toHaveAttribute("href", /tag=bestpicks-20/);
  // The mark is not a tab stop.
  const tabStops = await page.evaluate(
    () => document.querySelectorAll("plainlink-paid-mark[tabindex], plainlink-paid-mark a").length,
  );
  expect(tabStops).toBe(0);
  await page.close();
});

test("[paid-link] a link the page adds later is marked too", async ({ extensionContext }) => {
  const page = await openBestOfPage(extensionContext);
  await expect.poll(async () => Object.keys(await marksByLink(page)).length).toBe(3);
  await page.evaluate(() => {
    const lateLink = document.createElement("a");
    lateLink.id = "late";
    lateLink.href = "https://click.linksynergy.com/deeplink?id=abc&mid=1";
    lateLink.textContent = "Buy at Late Shop";
    const item = document.createElement("li");
    item.append(lateLink);
    document.querySelector("ol")?.append(item);
  });
  await expect.poll(async () => (await marksByLink(page)).late).toBe("Rakuten Advertising");
  await page.close();
});

test("[paid-link] a page that draws itself again at every mark is soon left without marks", async ({
  extensionContext,
}) => {
  const page = await openBestOfPage(extensionContext);
  await page.evaluate(() => {
    const list = document.querySelector("ol");
    if (list === null) {
      return;
    }
    const listHtml = `<li><a href="https://www.amazon.com/dp/B0ABCDEFGH?tag=bestpicks-20">Buy</a></li>`;
    list.innerHTML = listHtml;
    new MutationObserver(() => {
      if (list.querySelector("plainlink-paid-mark") !== null) {
        list.dataset.redrawCount = String(Number(list.dataset.redrawCount ?? "0") + 1);
        list.innerHTML = listHtml;
      }
    }).observe(list, { childList: true, subtree: true });
  });
  const redrawCount = () =>
    page.evaluate(() => Number(document.querySelector("ol")?.dataset.redrawCount ?? "0"));
  await expect.poll(redrawCount).toBeGreaterThanOrEqual(3);
  // A few refused marks, then it lets the page be: without the limit, one every 50 ms.
  await page.waitForTimeout(1_500);
  expect(await redrawCount()).toBeLessThanOrEqual(5);
  await page.close();
});

test("[paid-link] pausing or turning the marks off takes them off open pages", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const page = await openBestOfPage(extensionContext);
  const markCount = () => page.locator("plainlink-paid-mark").count();
  await expect.poll(markCount).toBe(3);
  await setPreferences(backgroundWorker, { isPaused: true, marksPaidLinks: true });
  await expect.poll(markCount).toBe(0);
  await setPreferences(backgroundWorker, { isPaused: false, marksPaidLinks: true });
  await expect.poll(markCount).toBe(3);
  await setPreferences(backgroundWorker, { isPaused: false, marksPaidLinks: false });
  await expect.poll(markCount).toBe(0);
  await page.close();
});

test("[paid-link] the popup says how many paid links the page holds, and who pays", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const page = await openBestOfPage(extensionContext);
  await expect.poll(async () => Object.keys(await marksByLink(page)).length).toBe(3);
  const tabId = await tabIdShowing(backgroundWorker, "https://reviews.example/kettles");
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?tab=${tabId}`);
  await expect(popup.getByTestId("paid-links-count")).toHaveText("Paid links on this page: 4");
  await expect(popup.getByTestId("paid-links-programs")).toHaveText(
    "Amazon Associates 2 · Marked sponsored by this site 1 · Skimlinks 1",
  );
  await popup.close();
  await page.close();
});

test("[paid-link] the settings page turns the marks off and on", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const settingsPage = await extensionContext.newPage();
  await settingsPage.goto(
    `chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?page=settings`,
  );
  const checkbox = settingsPage.getByTestId("mark-paid-links");
  await expect(checkbox).toBeChecked();
  await checkbox.uncheck();
  await expect
    .poll(() =>
      backgroundWorker.evaluate(
        async () =>
          (
            (await chrome.storage.local.get("preferences")).preferences as
              | { marksPaidLinks?: boolean }
              | undefined
          )?.marksPaidLinks,
      ),
    )
    .toBe(false);
  await expect(settingsPage.getByTestId("mark-paid-links")).not.toBeChecked();
  await settingsPage.close();
});

test("[paid-link] the marks pass axe on the review page", async ({ extensionContext }) => {
  const page = await openBestOfPage(extensionContext);
  await expect.poll(() => page.locator("plainlink-paid-mark").count()).toBe(3);
  const axeResults = await new AxeBuilder({ page }).include("main").analyze();
  expect(axeResults.violations).toEqual([]);
  await page.close();
});

/** A video page's description laid out as YouTube's: every link goes through its own redirect. */
const videoUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
const redirectTo = (target: string): string =>
  `https://www.youtube.com/redirect?event=video_description&redir_token=abc&q=${encodeURIComponent(target)}&v=dQw4w9WgXcQ`.replaceAll(
    "&",
    "&amp;",
  );
const videoPage = `<!doctype html><html lang="en"><title>My desk setup</title>
<div id="description"><span id="text">Everything on my desk:
<a id="lamp" href="${redirectTo("https://amzn.to/3xYzAbC")}">https://amzn.to/3xYzAbC</a>
<a id="chair" href="${redirectTo("https://www.amazon.com/dp/B0ABCDEFGH?tag=desk-20")}">https://www.amazon.com/dp/B0ABC...</a>
<a id="site" href="${redirectTo("https://maker.example/about")}">https://maker.example/about</a>
<a id="chapter" href="/watch?v=dQw4w9WgXcQ&amp;t=62s">1:02</a></span></div>`;

test("[paid-link] a YouTube description's paid links are marked, and its marks go with them", async ({
  extensionContext,
}) => {
  const page = await extensionContext.newPage();
  await page.route("https://www.youtube.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: videoPage }),
  );
  await page.goto(videoUrl);
  await expect
    .poll(() => marksByLink(page))
    .toEqual({ lamp: "Amazon Associates", chair: "Amazon Associates" });
  await expect(page.locator("#lamp")).toHaveAttribute("href", "https://amzn.to/3xYzAbC");
  // The next video opens in the same page: the old links go, and a mark must not outlive its own.
  await page.evaluate(() => {
    for (const oldLink of document.querySelectorAll("#text a")) {
      oldLink.remove();
    }
  });
  await expect.poll(() => page.locator("plainlink-paid-mark").count()).toBe(0);
  await page.close();
});
