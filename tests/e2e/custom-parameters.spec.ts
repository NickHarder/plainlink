/** UC-07 in Chromium: a parameter added in the popup is removed by the browser, until dropped. */
import { expect, extensionIdOf, receivedFor, tabIdShowing, test } from "./extension-fixture.ts";

const trackedUrl = "https://shop.example/item?id=7&newtracker=abc";

test.beforeEach(({ recordingServer }) => {
  recordingServer.receivedRequests.length = 0;
});

test("[DR-03] a parameter added in the popup is removed everywhere, and kept again once dropped", async ({
  extensionContext,
  backgroundWorker,
  recordingServer,
}) => {
  const page = await extensionContext.newPage();
  await page.goto("https://shop.example/start");
  const tabId = await tabIdShowing(backgroundWorker, "https://shop.example/start");
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?tab=${tabId}`);
  await popup.getByTestId("custom-name-input").fill("newtracker");
  await popup.getByTestId("add-custom-name").click();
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

  await popup.getByRole("button", { name: "Stop removing newtracker", exact: true }).click();
  await expect(popup.getByTestId("custom-name")).toHaveCount(0);
  await expect.poll(hasNewTrackerRule).toBe(false);
  recordingServer.receivedRequests.length = 0;
  await page.goto(trackedUrl);
  expect(receivedFor(recordingServer, trackedUrl)).toEqual(["/item?id=7&newtracker=abc"]);
  await popup.close();
  await page.close();
});
