/**
 * The page's address in trackers' reports, in Chromium: whichever way a report is sent, it arrives
 * whole but for the address, which is only the site's. A site turned off reports as it wants.
 */
import type { Page } from "@playwright/test";

import {
  expect,
  extensionIdOf,
  type RecordingServer,
  tabIdShowing,
  test,
  waitForSiteOffRule,
} from "./extension-fixture.ts";

const pageUrl = "https://clinic.example/results/hiv-test?patient=4411";
const site = encodeURIComponent("https://clinic.example");

/** Send a report in each of the ways trackers do, from the page itself. */
async function sendReports(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const here = encodeURIComponent(location.href);
    const earlier = encodeURIComponent("https://clinic.example/search?q=hiv");
    navigator.sendBeacon(
      `https://www.google-analytics.com/g/collect?by=beacon&dl=${here}&dr=${earlier}&en=x`,
      "beacon-body",
    );
    await fetch(`https://www.google-analytics.com/g/collect?by=fetch&dl=${here}&dr=${earlier}`, {
      method: "POST",
      mode: "no-cors",
      keepalive: true,
      body: "fetch-body",
    });
    await new Promise((resolve) => {
      const pixel = new Image();
      pixel.onload = resolve;
      pixel.onerror = resolve;
      pixel.src = `https://www.facebook.com/tr/?by=image&dl=${here}&rl=${earlier}&if=false`;
    });
    await new Promise((resolve) => {
      const script = document.createElement("script");
      script.onload = resolve;
      script.onerror = resolve;
      script.src = `https://googleads.g.doubleclick.net/pagead/viewthroughconversion/1/?by=script&url=${here}&ref=${earlier}`;
      document.head.append(script);
    });
    const request = new XMLHttpRequest();
    request.open("GET", `https://bat.bing.com/action/0?by=xhr&p=${here}&r=${earlier}&lt=1`);
    await new Promise((resolve) => {
      request.onloadend = resolve;
      request.send();
    });
  });
}

/** The reports the server received, in the order of their names. */
function reportsReceived(recordingServer: RecordingServer): string[] {
  return recordingServer.receivedRequests
    .filter(({ pathWithQuery }) => pathWithQuery.includes("by="))
    .map(({ method, pathWithQuery, body }) => `${method} ${pathWithQuery} ${body}`.trim())
    .sort();
}

test.beforeEach(({ backgroundWorker, recordingServer }) => {
  expect(backgroundWorker.url()).toMatch(/^chrome-extension:\/\//);
  recordingServer.receivedRequests.length = 0;
});

test("[GR-01] every kind of report arrives with the site in place of the page's address", async ({
  extensionContext,
  backgroundWorker,
  recordingServer,
}) => {
  const page = await extensionContext.newPage();
  await page.goto(pageUrl);
  await sendReports(page);
  await expect
    .poll(() => reportsReceived(recordingServer))
    .toEqual([
      `GET /action/0?by=xhr&p=${site}&r=${site}&lt=1`,
      `GET /pagead/viewthroughconversion/1/?by=script&url=${site}&ref=${site}`,
      `GET /tr/?by=image&dl=${site}&rl=${site}&if=false`,
      `POST /g/collect?by=beacon&dl=${site}&dr=${site}&en=x beacon-body`,
      `POST /g/collect?by=fetch&dl=${site}&dr=${site} fetch-body`,
    ]);
  const popup = await extensionContext.newPage();
  const tabId = await tabIdShowing(backgroundWorker, pageUrl);
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?tab=${tabId}`);
  await expect(popup.getByTestId("address-trimmed-for")).toHaveText(
    /^On this tab, shortened the page address in reports to: (?=.*Google Analytics)(?=.*Google Ads)(?=.*Meta Pixel)(?=.*Microsoft Advertising)/,
  );
  await expect(popup.getByTestId("nothing-cleaned")).toHaveCount(0);
  await popup.close();
  await page.close();
});

test("[DR-03] a site turned off sends its reports as it wrote them", async ({
  extensionContext,
  backgroundWorker,
  recordingServer,
}) => {
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({ siteSettings: { disabledHosts: ["clinic.example"] } });
  });
  await waitForSiteOffRule(backgroundWorker, "clinic.example", true);
  const page = await extensionContext.newPage();
  await page.goto(pageUrl);
  await sendReports(page);
  await expect.poll(() => reportsReceived(recordingServer).length).toBe(5);
  for (const report of reportsReceived(recordingServer)) {
    expect(report).toContain(encodeURIComponent(pageUrl));
  }
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({ siteSettings: { disabledHosts: [] } });
  });
  await waitForSiteOffRule(backgroundWorker, "clinic.example", false);
  await page.close();
});
