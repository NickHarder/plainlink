/**
 * EC-09 in Chromium: keep one name on one site from the popup; the browser then leaves it there,
 * still removes it elsewhere, and still removes every other name on that site.
 */
import { expect, extensionIdOf, receivedFor, tabIdShowing, test } from "./extension-fixture.ts";

const youTubeShareUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=AbC&utm_source=share";
const spotifyShareUrl = "https://open.spotify.com/track/x?si=AbC";

test.beforeEach(({ recordingServer }) => {
  recordingServer.receivedRequests.length = 0;
});

test("[DR-03] a name kept on a site from the popup stays there and is removed elsewhere", async ({
  extensionContext,
  backgroundWorker,
  recordingServer,
}) => {
  const page = await extensionContext.newPage();
  await page.goto(youTubeShareUrl);
  expect(receivedFor(recordingServer, youTubeShareUrl)).toEqual(["/watch?v=dQw4w9WgXcQ"]);
  const tabId = await tabIdShowing(backgroundWorker, "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?tab=${tabId}`);
  await popup
    .getByRole("button", { name: "Keep here: si on www.youtube.com", exact: true })
    .click();
  await expect(popup.getByTestId("kept-name")).toHaveText(["si"]);
  await expect
    .poll(async () =>
      backgroundWorker.evaluate(async () => {
        const dynamicRules = await chrome.declarativeNetRequest.getDynamicRules();
        return dynamicRules.some((dynamicRule) =>
          (dynamicRule.condition.requestDomains ?? []).includes("www.youtube.com"),
        );
      }),
    )
    .toBe(true);

  recordingServer.receivedRequests.length = 0;
  await page.goto(youTubeShareUrl);
  expect(receivedFor(recordingServer, youTubeShareUrl)).toEqual(["/watch?v=dQw4w9WgXcQ&si=AbC"]);
  await page.goto(spotifyShareUrl);
  expect(receivedFor(recordingServer, spotifyShareUrl)).toEqual(["/track/x"]);

  // The popup follows its tab, so the tab goes back to the site the name is kept on.
  await page.goto(youTubeShareUrl);
  await popup
    .getByRole("button", { name: "Remove again: si on www.youtube.com", exact: true })
    .click();
  await expect(popup.getByTestId("kept-name")).toHaveCount(0);
  await expect
    .poll(async () =>
      backgroundWorker.evaluate(async () => {
        const dynamicRules = await chrome.declarativeNetRequest.getDynamicRules();
        return dynamicRules.some((dynamicRule) =>
          (dynamicRule.condition.requestDomains ?? []).includes("www.youtube.com"),
        );
      }),
    )
    .toBe(false);
  recordingServer.receivedRequests.length = 0;
  await page.goto(youTubeShareUrl);
  expect(receivedFor(recordingServer, youTubeShareUrl)).toEqual(["/watch?v=dQw4w9WgXcQ"]);
  await popup.close();
  await page.close();
});
