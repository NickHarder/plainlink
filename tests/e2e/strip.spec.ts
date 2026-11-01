/**
 * EC-04, EC-03: a tracked visit reaches the server clean, and the address bar shows the clean URL,
 * whether the URL is typed, clicked on a page or loaded in a frame.
 */
import { cleanUrl } from "../../src/core/clean-url.ts";
import { globalTrackingParameterNames } from "../../src/rules/data.ts";
import { expect, pathWithQueryOf, receivedFor, test } from "./extension-fixture.ts";

const trackedUrl = "https://news.example/story?utm_source=newsletter&id=7";
const expectedCleanUrl = "https://news.example/story?id=7";

test.beforeEach(({ recordingServer }) => {
  recordingServer.receivedRequests.length = 0;
});

test("[NS-01] a typed URL with utm_source reaches the server and the address bar without it", async ({
  extensionContext,
  backgroundWorker,
  recordingServer,
}) => {
  expect(backgroundWorker.url()).toMatch(/^chrome-extension:\/\//);
  expect(cleanUrl(trackedUrl, globalTrackingParameterNames).url).toBe(expectedCleanUrl);
  const page = await extensionContext.newPage();
  await page.goto(trackedUrl);
  expect(receivedFor(recordingServer, trackedUrl)).toEqual([pathWithQueryOf(expectedCleanUrl)]);
  expect(page.url()).toBe(expectedCleanUrl);
});

test("[NS-01] a clicked link with utm_source lands clean in the address bar", async ({
  extensionContext,
  backgroundWorker,
  recordingServer,
}) => {
  expect(backgroundWorker.url()).toMatch(/^chrome-extension:\/\//);
  const page = await extensionContext.newPage();
  await page.goto(`https://links.example/__fixture/link?target=${encodeURIComponent(trackedUrl)}`);
  await Promise.all([page.waitForURL(expectedCleanUrl), page.click("#tracked-link")]);
  expect(receivedFor(recordingServer, trackedUrl)).toEqual([pathWithQueryOf(expectedCleanUrl)]);
  expect(page.url()).toBe(expectedCleanUrl);
});

test("[NS-01] a frame loading a URL with utm_source loads it clean", async ({
  extensionContext,
  backgroundWorker,
  recordingServer,
}) => {
  expect(backgroundWorker.url()).toMatch(/^chrome-extension:\/\//);
  const page = await extensionContext.newPage();
  await page.goto(
    `https://frames.example/__fixture/frame?target=${encodeURIComponent(trackedUrl)}`,
  );
  const trackedFrame = page.frameLocator("#tracked-frame");
  await expect(trackedFrame.locator("title")).toHaveCount(1);
  expect(receivedFor(recordingServer, trackedUrl)).toEqual([pathWithQueryOf(expectedCleanUrl)]);
  const frameUrls = page.frames().map((frame) => frame.url());
  expect(frameUrls).toContain(expectedCleanUrl);
});
