/** UC-07 in Chromium: a parameter added in the popup is removed by the browser, until dropped. */
import { expect, extensionIdOf, receivedFor, test } from "./extension-fixture.ts";

const trackedUrl = "https://shop.example/item?id=7&newtracker=abc";

test.beforeEach(({ recordingServer }) => {
  recordingServer.receivedRequests.length = 0;
});

test("[DR-03] a tag added on the settings page is removed everywhere, and kept again once dropped", async ({
  extensionContext,
  backgroundWorker,
  recordingServer,
}) => {
  const page = await extensionContext.newPage();
  // The user's own names moved from the toolbar popup to the settings page, so the popup fits
  // Chrome's 600 px (the fresh-eyes review of 2026-12-13); Enter adds a name, as a form does.
  const popup = await extensionContext.newPage();
  await popup.goto(
    `chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?page=settings`,
  );
  await popup.getByTestId("custom-name-input").fill("newtracker");
  await popup.getByTestId("custom-name-input").press("Enter");
  await expect(popup.getByTestId("custom-name")).toHaveText(["newtracker"]);
  const hasNewTrackerRule = () =>
    backgroundWorker.evaluate(async () => {
      const dynamicRules = await chrome.declarativeNetRequest.getDynamicRules();
      return dynamicRules.some((dynamicRule) =>
        (dynamicRule.action.redirect?.transform?.queryTransform?.removeParams ?? []).includes(
          "newtracker",
        ),
      );
    });
  await expect.poll(hasNewTrackerRule).toBe(true);
  recordingServer.receivedRequests.length = 0;
  await page.goto(trackedUrl);
  expect(receivedFor(recordingServer, trackedUrl)).toEqual(["/item?id=7"]);

  await popup.getByRole("button", { name: "Remove: newtracker", exact: true }).click();
  await expect(popup.getByTestId("custom-name")).toHaveCount(0);
  await expect.poll(hasNewTrackerRule).toBe(false);
  recordingServer.receivedRequests.length = 0;
  await page.goto(trackedUrl);
  expect(receivedFor(recordingServer, trackedUrl)).toEqual(["/item?id=7&newtracker=abc"]);
  await popup.close();
  await page.close();
});

test("[DR-03] the settings page says why a name is refused, and adds nothing", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const popup = await extensionContext.newPage();
  await popup.goto(
    `chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?page=settings`,
  );
  await popup.getByTestId("custom-name-input").fill("id");
  await popup.getByTestId("add-custom-name").click();
  await expect(popup.getByTestId("custom-name-refused")).toHaveText(
    "Many sites need id to work, so it can't be removed everywhere.",
  );
  await expect(popup.getByTestId("custom-name")).toHaveCount(0);
  await popup.close();
});
