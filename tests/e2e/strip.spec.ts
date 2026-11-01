/** EC-04, EC-03: a tracked visit reaches the server clean, and the address bar shows the clean URL. */
import { cleanUrl } from "../../src/core/clean-url.ts";
import { globalTrackingParameterNames } from "../../src/rules/data.ts";
import { expect, test } from "./extension-fixture.ts";

test("[NS-01] a visit with utm_source reaches the server and the address bar without it", async ({
  extensionContext,
  backgroundWorker,
  recordingServer,
}) => {
  expect(backgroundWorker.url()).toMatch(/^chrome-extension:\/\//);
  const trackedUrl = `${recordingServer.origin}/a?utm_source=x&id=7`;
  const expectedCleanUrl = cleanUrl(trackedUrl, globalTrackingParameterNames).url;
  const page = await extensionContext.newPage();
  await page.goto(trackedUrl);
  const pagePaths = recordingServer.receivedPaths.filter((receivedPath) =>
    receivedPath.startsWith("/a"),
  );
  const expectedCleanPath = new URL(expectedCleanUrl).pathname + new URL(expectedCleanUrl).search;
  expect(pagePaths).toEqual([expectedCleanPath]);
  expect(page.url()).toBe(expectedCleanUrl);
  expect(page.url()).toBe(`${recordingServer.origin}/a?id=7`);
});
