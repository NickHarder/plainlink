/**
 * Link privacy in Chromium: a link's `ping` beacon is never sent, and another site learns only the
 * page's origin as referrer, in the header and in `document.referrer`, even on a page that asks
 * for the full address. A site turned off is left as it is.
 */
import { expect, test, waitForSiteOffRule } from "./extension-fixture.ts";

const destinationUrl = "https://destination.example/landing";
const leakyPageUrl = `https://source.example/__fixture/leaky-link?secret=account-42&target=${encodeURIComponent(destinationUrl)}`;

test.beforeEach(({ backgroundWorker, recordingServer }) => {
  expect(backgroundWorker.url()).toMatch(/^chrome-extension:\/\//);
  recordingServer.receivedRequests.length = 0;
});

test("[GR-01] a clicked link sends no ping and only the page's origin as referrer", async ({
  extensionContext,
  recordingServer,
}) => {
  const page = await extensionContext.newPage();
  await page.goto(leakyPageUrl);
  await Promise.all([page.waitForURL(destinationUrl), page.click("#tracked-link")]);
  await page.waitForTimeout(500);
  const landingRequests = recordingServer.receivedRequests.filter(
    (receivedRequest) => receivedRequest.pathWithQuery === "/landing",
  );
  expect(landingRequests.map((landingRequest) => landingRequest.referer)).toEqual([
    "https://source.example/",
  ]);
  expect(await page.evaluate(() => document.referrer)).toBe("https://source.example/");
  const pings = recordingServer.receivedRequests.filter((receivedRequest) =>
    receivedRequest.pathWithQuery.startsWith("/__ping"),
  );
  expect(pings).toEqual([]);
  await page.close();
});

test("[DR-03] on a site turned off, the page's own referrer policy and ping are left alone", async ({
  extensionContext,
  backgroundWorker,
  recordingServer,
}) => {
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({ siteSettings: { disabledHosts: ["source.example"] } });
  });
  await waitForSiteOffRule(backgroundWorker, "source.example", true);
  const page = await extensionContext.newPage();
  await page.goto(leakyPageUrl);
  await Promise.all([page.waitForURL(destinationUrl), page.click("#tracked-link")]);
  await expect
    .poll(() =>
      recordingServer.receivedRequests.some((receivedRequest) =>
        receivedRequest.pathWithQuery.startsWith("/__ping"),
      ),
    )
    .toBe(true);
  const landingRequest = recordingServer.receivedRequests.find(
    (receivedRequest) => receivedRequest.pathWithQuery === "/landing",
  );
  expect(landingRequest?.referer).toBe(leakyPageUrl);
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({ siteSettings: { disabledHosts: [] } });
  });
  await waitForSiteOffRule(backgroundWorker, "source.example", false);
  await page.close();
});
