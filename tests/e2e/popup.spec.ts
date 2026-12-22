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

test("[DR-02] the popup is one short screen: the settings that hold everywhere are on the settings page", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const page = await extensionContext.newPage();
  await page.goto("https://shop.example/p?utm_source=news");
  const tabId = await tabIdShowing(backgroundWorker, "https://shop.example/p");
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?tab=${tabId}`);
  await expect(popup.getByTestId("cleaned-link-count")).toHaveText("1");
  await expect(popup.getByTestId("pause-switch")).toBeVisible();
  await expect(popup.getByTestId("open-settings-page")).toBeVisible();
  await expect(popup.getByTestId("report-problem")).toBeVisible();
  for (const settingsOnlyControl of [
    "count-on-button",
    "custom-name-input",
    "export-settings",
    "test-link-input",
  ]) {
    await expect(popup.getByTestId(settingsOnlyControl)).toHaveCount(0);
  }
  const settingsPage = await extensionContext.newPage();
  await settingsPage.goto(
    `chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?page=settings`,
  );
  for (const settingsOnlyControl of [
    "count-on-button",
    "custom-name-input",
    "export-settings",
    "test-link-input",
    "pause-switch",
  ]) {
    await expect(settingsPage.getByTestId(settingsOnlyControl)).toHaveCount(1);
  }
  await settingsPage.close();
  await popup.close();
  await page.close();
});

test("[DR-02] a link that arrives through a newsletter's click counter is counted, once", async ({
  extensionContext,
  backgroundWorker,
  recordingServer,
}) => {
  const page = await extensionContext.newPage();
  const landingUrl = "https://hop.example/story?id=7&utm_source=news&fbclid=x";
  await page.goto(`https://hop.example/__fixture/click?target=${encodeURIComponent(landingUrl)}`);
  expect(page.url()).toBe("https://hop.example/story?id=7");
  expect(recordingServer.receivedRequests.map(({ pathWithQuery }) => pathWithQuery)).toContain(
    "/story?id=7",
  );
  const tabId = await tabIdShowing(backgroundWorker, "https://hop.example/story?id=7");
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?tab=${tabId}`);
  await expect(popup.getByTestId("removed-name")).toHaveText(["utm_source", "fbclid"]);
  await expect(popup.getByTestId("cleaned-link-count")).toHaveText("1");

  // Turned off, the site keeps its trackers and the count stays as it was.
  await popup.getByTestId("site-switch").click();
  await expect(popup.getByTestId("site-off")).toBeVisible();
  await expect
    .poll(async () => {
      await page.goto(
        `https://hop.example/__fixture/click?target=${encodeURIComponent(landingUrl)}`,
      );
      return page.url();
    })
    .toBe(landingUrl);
  await expect(popup.getByTestId("cleaned-link-count")).toHaveText("1");
  await backgroundWorker.evaluate(() => chrome.storage.local.remove("siteSettings"));
  await popup.close();
  await page.close();
});
