/** EC-07 in Chromium: after a tracked visit the popup shows the count and what was removed. */
import { expect, extensionIdOf, tabIdShowing, test } from "./extension-fixture.ts";

test.beforeEach(({ recordingServer }) => {
  recordingServer.receivedRequests.length = 0;
});

test("[DR-02] the popup counts the cleaned links on this tab and names what was removed", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const page = await extensionContext.newPage();
  await page.goto("https://shop.example/p?id=7&utm_source=news&fbclid=x");
  await page.goto("https://shop.example/q?utm_source=news");
  const tabId = await tabIdShowing(backgroundWorker, "https://shop.example/q");
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?tab=${tabId}`);
  await expect(popup.getByTestId("cleaned-link-count")).toHaveText("2");
  await expect(popup.getByTestId("removed-name")).toHaveText(["utm_source", "fbclid"]);
  await expect(popup.getByTestId("removed-name-count")).toHaveText(["×2", "×1"]);
  await popup.close();
  await page.close();
});

test("[DR-02] the popup says Plainlink does not run on a page that is not a web page, such as its own", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html`);
  await popup.bringToFront();
  await popup.reload();
  await expect(popup.getByTestId("not-a-web-page")).toBeVisible();
  await popup.close();
});

test("[DR-02] the popup says Plainlink is on for the site, and that nothing was found yet", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const page = await extensionContext.newPage();
  await page.goto("https://quiet.example/page");
  const tabId = await tabIdShowing(backgroundWorker, "https://quiet.example/page");
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?tab=${tabId}`);
  await expect(popup.getByTestId("popup-status")).toHaveText("On for quiet.example");
  await expect(popup.getByTestId("nothing-cleaned")).toBeVisible();
  await popup.close();
  await page.close();
});

test("[DR-03] on a site turned off, the popup does not say links are cleaned there", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const page = await extensionContext.newPage();
  await page.goto("https://quiet-off.example/page");
  const tabId = await tabIdShowing(backgroundWorker, "https://quiet-off.example/page");
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?tab=${tabId}`);
  await popup.getByTestId("site-switch").click();
  await expect(popup.getByTestId("site-off")).toBeVisible();
  await expect(popup.getByTestId("nothing-cleaned")).toHaveCount(0);
  await popup.getByTestId("site-switch").click();
  await expect(popup.getByTestId("popup-status")).toBeVisible();
  await popup.close();
  await page.close();
});

test("[DR-02] the popup fits in Chrome's 600 px popup with many names removed", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const page = await extensionContext.newPage();
  await page.goto(
    "https://many.example/p?utm_source=a&utm_medium=b&utm_campaign=c&utm_term=d&utm_content=e&fbclid=f&gclid=g",
  );
  const tabId = await tabIdShowing(backgroundWorker, "https://many.example/p");
  const popup = await extensionContext.newPage();
  await popup.setViewportSize({ width: 300, height: 600 });
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?tab=${tabId}`);
  await expect(popup.getByTestId("removed-name")).toHaveCount(7);
  const contentHeightInPixels = await popup.evaluate(() => document.documentElement.scrollHeight);
  expect(contentHeightInPixels).toBeLessThanOrEqual(600);
  await popup.close();
  await page.close();
});
