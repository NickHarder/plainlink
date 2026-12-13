/** Pause everywhere, the running total and the count on the toolbar button, in Chromium. */
import { expect, extensionIdOf, receivedFor, tabIdShowing, test } from "./extension-fixture.ts";

const trackedUrl = "https://pause.example/story?utm_source=news&id=7";

test.beforeEach(({ recordingServer }) => {
  recordingServer.receivedRequests.length = 0;
});

test("[DR-03] pausing everywhere stops cleaning, and resuming starts it again", async ({
  extensionContext,
  backgroundWorker,
  recordingServer,
}) => {
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html`);
  const ruleCount = () =>
    backgroundWorker.evaluate(
      async () => (await chrome.declarativeNetRequest.getDynamicRules()).length,
    );
  const wrappedUrl =
    "https://www.google.com/url?q=https%3A%2F%2Fnews.example%2Fstory%3Futm_source%3Dx";
  const openPage = await extensionContext.newPage();
  await openPage.goto(
    `https://open.example/__fixture/link?target=${encodeURIComponent(wrappedUrl)}`,
  );
  await popup.getByTestId("pause-switch").click();
  await expect(popup.getByTestId("paused-notice")).toBeVisible();
  await expect.poll(ruleCount).toBe(0);
  const page = await extensionContext.newPage();
  await page.goto(trackedUrl);
  expect(receivedFor(recordingServer, trackedUrl)).toEqual(["/story?utm_source=news&id=7"]);

  // The page opened before the pause adds a link afterwards, as an endless list does: pausing
  // reaches the open page without a reload, so pressing the new link leaves it as it is.
  await openPage.evaluate((lateWrappedUrl) => {
    const lateLink = document.createElement("a");
    lateLink.id = "late-link";
    lateLink.href = lateWrappedUrl;
    lateLink.textContent = "late";
    document.body.append(lateLink);
  }, wrappedUrl);
  await openPage.locator("#late-link").dispatchEvent("mousedown");
  await expect(openPage.locator("#late-link")).toHaveAttribute("href", wrappedUrl);
  await openPage.close();

  await popup.getByTestId("pause-switch").click();
  await expect(popup.getByTestId("paused-notice")).toHaveCount(0);
  await expect.poll(ruleCount).toBeGreaterThan(0);
  recordingServer.receivedRequests.length = 0;
  await page.goto(trackedUrl);
  expect(receivedFor(recordingServer, trackedUrl)).toEqual(["/story?id=7"]);
  await page.close();
  await popup.close();
});

test("[DR-02] the settings page shows how many links were cleaned since install, and it grows", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const lifetimeCount = () =>
    backgroundWorker.evaluate(
      async () =>
        (await chrome.storage.local.get("lifetimeCleanedCount")).lifetimeCleanedCount ?? 0,
    );
  const countBefore = Number(await lifetimeCount());
  const page = await extensionContext.newPage();
  await page.goto("https://total.example/a?utm_source=x");
  await page.goto("https://total.example/b?fbclid=y");
  await expect.poll(async () => Number(await lifetimeCount())).toBe(countBefore + 2);
  const popup = await extensionContext.newPage();
  await popup.goto(
    `chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?page=settings`,
  );
  await expect(popup.getByTestId("lifetime-count")).toHaveText(String(countBefore + 2));
  await popup.close();
  await page.close();
});

test("[DR-02] with the count turned on, the toolbar button shows this tab's cleanings", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const popup = await extensionContext.newPage();
  await popup.goto(
    `chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?page=settings`,
  );
  await popup.getByTestId("count-on-button").check();
  await expect
    .poll(() =>
      backgroundWorker.evaluate(
        async () =>
          (
            (await chrome.storage.local.get("preferences")).preferences as {
              showsCountOnButton?: boolean;
            }
          )?.showsCountOnButton,
      ),
    )
    .toBe(true);
  const page = await extensionContext.newPage();
  await page.goto("https://badge.example/a?utm_source=x");
  await page.goto("https://badge.example/b?gclid=y");
  const tabId = await tabIdShowing(backgroundWorker, "https://badge.example/b");
  await expect
    .poll(() =>
      backgroundWorker.evaluate(
        (badgeTabId) => chrome.action.getBadgeText({ tabId: badgeTabId }),
        tabId,
      ),
    )
    .toBe("2");
  await popup.getByTestId("count-on-button").uncheck();
  await expect
    .poll(() =>
      backgroundWorker.evaluate(
        (badgeTabId) => chrome.action.getBadgeText({ tabId: badgeTabId }),
        tabId,
      ),
    )
    .toBe("");
  await page.close();
  await popup.close();
});
