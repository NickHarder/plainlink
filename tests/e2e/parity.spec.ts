/**
 * EC-03: every corpus URL through Chromium, one test per URL. The server must receive exactly what
 * `cleanForSite` returns, and the address bar must show it: the browser and the core cannot
 * disagree. The tests share one browser (the fixture's worker scope), so each starts from a clean
 * request log.
 */
import { cleanForSite } from "../../src/core/clean-url.ts";
import { trackingRuleData } from "../../src/rules/data.ts";
import { mustNotTouchUrls, trackedCases } from "../corpus/cases.ts";
import { expect, pathWithQueryOf, receivedFor, test } from "./extension-fixture.ts";

test.beforeEach(({ backgroundWorker, recordingServer }) => {
  expect(backgroundWorker.url()).toMatch(/^chrome-extension:\/\//);
  recordingServer.receivedRequests.length = 0;
});

for (const trackedCase of trackedCases) {
  test(`[NS-01] ${trackedCase.trackedUrl} lands clean on the server and in the address bar`, async ({
    extensionContext,
    recordingServer,
  }) => {
    const page = await extensionContext.newPage();
    await page.goto(trackedCase.trackedUrl);
    expect(receivedFor(recordingServer, trackedCase.trackedUrl)).toEqual([
      pathWithQueryOf(trackedCase.expectedCleanUrl),
    ]);
    expect(page.url()).toBe(trackedCase.expectedCleanUrl);
    await page.close();
  });
}

const corpusUrls = [
  ...trackedCases.map((trackedCase) => trackedCase.trackedUrl),
  ...mustNotTouchUrls,
];

for (const corpusUrl of corpusUrls) {
  test(`[DR-01] the server receives what cleanForSite returns for ${corpusUrl}`, async ({
    extensionContext,
    recordingServer,
  }) => {
    const page = await extensionContext.newPage();
    await page.goto(corpusUrl);
    const coreResult = cleanForSite(corpusUrl, trackingRuleData).url;
    expect(receivedFor(recordingServer, corpusUrl)).toEqual([pathWithQueryOf(coreResult)]);
    await page.close();
  });
}

for (const untouchedUrl of mustNotTouchUrls) {
  test(`[GR-01] ${untouchedUrl} reaches the server byte for byte`, async ({
    extensionContext,
    recordingServer,
  }) => {
    const page = await extensionContext.newPage();
    await page.goto(untouchedUrl);
    expect(receivedFor(recordingServer, untouchedUrl)).toEqual([pathWithQueryOf(untouchedUrl)]);
    await page.close();
  });
}
