/**
 * EC-08 in Chromium: "off on this site" from the popup leaves that site's links alone, and only
 * that site's; turning it back on cleans again.
 */
import {
  expect,
  extensionIdOf,
  pathWithQueryOf,
  receivedFor,
  tabIdShowing,
  test,
  waitForSiteOffRule,
} from "./extension-fixture.ts";

const offSiteTrackedUrl = "https://breaks.example/app?utm_source=news&id=7";
const otherSiteTrackedUrl = "https://news.example/story?utm_source=news&id=7";

test.beforeEach(({ recordingServer }) => {
  recordingServer.receivedRequests.length = 0;
});

test("[DR-03] a site turned off in the popup is left alone, another site is still cleaned", async ({
  extensionContext,
  backgroundWorker,
  recordingServer,
}) => {
  const page = await extensionContext.newPage();
  await page.goto("https://breaks.example/app?id=7");
  const tabId = await tabIdShowing(backgroundWorker, "https://breaks.example/app?id=7");
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?tab=${tabId}`);
  await popup.getByTestId("site-switch").click();
  await waitForSiteOffRule(backgroundWorker, "breaks.example", true);
  await expect(popup.getByTestId("site-off")).toBeVisible();

  recordingServer.receivedRequests.length = 0;
  await page.goto(offSiteTrackedUrl);
  expect(receivedFor(recordingServer, offSiteTrackedUrl)).toEqual([
    pathWithQueryOf(offSiteTrackedUrl),
  ]);
  await page.goto(otherSiteTrackedUrl);
  expect(receivedFor(recordingServer, otherSiteTrackedUrl)).toEqual(["/story?id=7"]);

  // The popup follows its tab, so the tab goes back to the site before it is turned on again.
  await page.goto("https://breaks.example/app?id=7");
  await expect(popup.getByTestId("site-off")).toBeVisible();
  await popup.getByTestId("site-switch").click();
  await waitForSiteOffRule(backgroundWorker, "breaks.example", false);
  recordingServer.receivedRequests.length = 0;
  await page.goto(offSiteTrackedUrl);
  expect(receivedFor(recordingServer, offSiteTrackedUrl)).toEqual(["/app?id=7"]);
  await popup.close();
  await page.close();
});

test("[DR-03] the content script leaves wrapped links alone on a site turned off", async ({
  extensionContext,
  backgroundWorker,
}) => {
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({ siteSettings: { disabledHosts: ["wrapped-off.example"] } });
  });
  await waitForSiteOffRule(backgroundWorker, "wrapped-off.example", true);
  const wrappedUrl = "https://www.google.com/url?q=https%3A%2F%2Fnews.example%2Fstory";
  const page = await extensionContext.newPage();
  await page.goto(
    `https://wrapped-off.example/__fixture/link?target=${encodeURIComponent(wrappedUrl)}`,
  );
  await page.locator("#tracked-link").dispatchEvent("mousedown");
  await expect(page.locator("#tracked-link")).toHaveAttribute("href", wrappedUrl);
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({ siteSettings: { disabledHosts: [] } });
  });
  await waitForSiteOffRule(backgroundWorker, "wrapped-off.example", false);
  await page.close();
});

test("[DR-03] a wrapped link to a site turned off keeps its parameters, on any page", async ({
  extensionContext,
  backgroundWorker,
}) => {
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({ siteSettings: { disabledHosts: ["breaks.example"] } });
  });
  await waitForSiteOffRule(backgroundWorker, "breaks.example", true);
  const wrappedUrl =
    "https://www.google.com/url?q=https%3A%2F%2Fbreaks.example%2Fapp%3Futm_source%3Dx";
  const page = await extensionContext.newPage();
  await page.goto(`https://search.example/__fixture/link?target=${encodeURIComponent(wrappedUrl)}`);
  await page.locator("#tracked-link").dispatchEvent("mousedown");
  await expect(page.locator("#tracked-link")).toHaveAttribute(
    "href",
    "https://breaks.example/app?utm_source=x",
  );
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({ siteSettings: { disabledHosts: [] } });
  });
  await waitForSiteOffRule(backgroundWorker, "breaks.example", false);
  await page.close();
});
