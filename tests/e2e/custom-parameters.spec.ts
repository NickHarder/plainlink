/** UC-07 in Chromium: a parameter added in the popup is removed by the browser, until dropped. */
import { expect, extensionIdOf, receivedFor, tabIdShowing, test } from "./extension-fixture.ts";

const trackedUrl = "https://shop.example/item?id=7&newtracker=abc";

test.beforeEach(({ recordingServer }) => {
  recordingServer.receivedRequests.length = 0;
});

test("[DR-03] a parameter added on the settings page is removed everywhere, and kept again once dropped", async ({
  extensionContext,
  backgroundWorker,
  recordingServer,
}) => {
  const page = await extensionContext.newPage();
  await page.goto("https://shop.example/start");
  const tabId = await tabIdShowing(backgroundWorker, "https://shop.example/start");
  const popup = await extensionContext.newPage();
  await popup.goto(
    `chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?tab=${tabId}&page=settings`,
  );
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
    "id is used by many sites to work, so it cannot be removed everywhere.",
  );
  await expect(popup.getByTestId("custom-name")).toHaveCount(0);
  await popup.close();
});
