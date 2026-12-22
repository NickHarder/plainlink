/**
 * Links on real kinds of page, in Chromium: a page that sets its own referrer policy, one that wraps
 * a link only as it is pressed, one that keeps its links in a shadow root, one that adds or
 * recycles links, and a site turned off that is built from another site's frames.
 */
import type { BrowserContext, Page } from "@playwright/test";

import { expect, receivedFor, test, waitForSiteOffRule } from "./extension-fixture.ts";

const destinationUrl = "https://destination.example/landing";
const wrappedDestination = `https://www.google.com/url?q=${encodeURIComponent(destinationUrl)}`;

test.beforeEach(({ backgroundWorker, recordingServer }) => {
  expect(backgroundWorker.url()).toMatch(/^chrome-extension:\/\//);
  recordingServer.receivedRequests.length = 0;
});

/** Open a page made of the given HTML. */
async function openPageWith(extensionContext: BrowserContext, body: string): Promise<Page> {
  const page = await extensionContext.newPage();
  await page.route("https://made.example/**", (route) =>
    route.fulfill({ contentType: "text/html", body: `<!doctype html><title>made</title>${body}` }),
  );
  await page.goto("https://made.example/page?secret=42");
  return page;
}

for (const [headerPolicy, expectedReferrer] of [
  // Regression (2026-12-22): a page that sent no referrer at all was made to send its origin.
  ["no-referrer", ""],
  ["same-origin", ""],
  // And a page whose header leaks its address is capped by the browser's own rule.
  ["unsafe-url", "https://source.example/"],
  ["no-referrer-when-downgrade", "https://source.example/"],
] as const) {
  test(`[GR-01] a page whose header asks for ${headerPolicy} sends "${expectedReferrer}" as referrer`, async ({
    extensionContext,
    recordingServer,
  }) => {
    const page = await extensionContext.newPage();
    await page.goto(
      `https://source.example/__fixture/link?secret=42&header-policy=${headerPolicy}&target=${encodeURIComponent(destinationUrl)}`,
    );
    await Promise.all([page.waitForURL(destinationUrl), page.click("#tracked-link")]);
    const landingRequest = recordingServer.receivedRequests.find(
      (receivedRequest) => receivedRequest.pathWithQuery === "/landing",
    );
    expect(landingRequest?.referer).toBe(expectedReferrer);
    await page.close();
  });
}

test("[DR-04] a link the page wraps only as it is pressed still goes straight there", async ({
  extensionContext,
  recordingServer,
}) => {
  const page = await openPageWith(
    extensionContext,
    `<a id="link" href="${destinationUrl}">story</a><script>
      const link = document.getElementById("link");
      link.addEventListener("mousedown", () => { link.href = "${wrappedDestination}"; });
    </script>`,
  );
  await page.click("#link");
  await page.waitForURL(destinationUrl);
  expect(receivedFor(recordingServer, "https://www.google.com/url")).toEqual([]);
  await page.close();
});

test("[DR-04] a wrapped link inside an open shadow root is unwrapped when pressed", async ({
  extensionContext,
  recordingServer,
}) => {
  const page = await openPageWith(
    extensionContext,
    `<div id="host"></div><script>
      document.getElementById("host").attachShadow({ mode: "open" }).innerHTML =
        '<a id="link" href="${wrappedDestination}"><b>story</b></a>';
    </script>`,
  );
  await page.click("#link b");
  await page.waitForURL(destinationUrl);
  expect(receivedFor(recordingServer, "https://www.google.com/url")).toEqual([]);
  await page.close();
});

test("[DR-04] a wrapped link the page adds later shows where it goes before it is pressed", async ({
  extensionContext,
}) => {
  const page = await openPageWith(extensionContext, "<main></main>");
  await page.evaluate((href) => {
    const list = document.createElement("ul");
    list.innerHTML = `<li><a id="late" href="${href}">story</a></li>`;
    document.querySelector("main")?.append(list);
  }, wrappedDestination);
  await expect(page.locator("#late")).toHaveAttribute("href", destinationUrl);
  await page.close();
});

test("[paid-link] a link the page reuses for another address loses a mark that no longer holds", async ({
  extensionContext,
}) => {
  const page = await openPageWith(
    extensionContext,
    `<p><a id="link" href="https://amzn.to/3xYzAbC">pick</a></p>`,
  );
  const marks = page.locator("plainlink-paid-mark");
  await expect(marks).toHaveCount(1);
  await page.evaluate(() => {
    document.getElementById("link")?.setAttribute("href", "https://maker.example/kettle");
  });
  await expect(marks).toHaveCount(0);
  await page.evaluate(() => {
    document.getElementById("link")?.setAttribute("href", "https://awin1.com/cread.php?a=1");
  });
  await expect(marks).toHaveAttribute("data-program", "Awin");
  await page.close();
});

test("[DR-03] turning a site off reaches the frames of other sites it is built from", async ({
  extensionContext,
  backgroundWorker,
  recordingServer,
}) => {
  const framedUrl = "https://checkout.example/__fixture/frame-inner?utm_source=shop&id=7";
  const shopUrl = `https://shop-off.example/__fixture/frame?target=${encodeURIComponent(framedUrl)}`;
  const page = await extensionContext.newPage();
  await page.goto(shopUrl);
  expect(receivedFor(recordingServer, framedUrl)).toEqual(["/__fixture/frame-inner?id=7"]);
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({ siteSettings: { disabledHosts: ["shop-off.example"] } });
  });
  await waitForSiteOffRule(backgroundWorker, "shop-off.example", true);
  recordingServer.receivedRequests.length = 0;
  await page.goto(shopUrl);
  expect(receivedFor(recordingServer, framedUrl)).toEqual([
    "/__fixture/frame-inner?utm_source=shop&id=7",
  ]);
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({ siteSettings: { disabledHosts: [] } });
  });
  await waitForSiteOffRule(backgroundWorker, "shop-off.example", false);
  await page.close();
});

test("[GR-03] the clipboard's hidden document is closed soon after a copy", async ({
  backgroundWorker,
}) => {
  await backgroundWorker.evaluate(async () => {
    const copy = (globalThis as { copyCleanLinkForMenu?: (link: string) => Promise<void> })
      .copyCleanLinkForMenu;
    await Promise.all([copy?.("https://a.example/"), copy?.("https://b.example/")]);
  });
  await expect
    .poll(() =>
      backgroundWorker.evaluate(async () => {
        const openDocuments = await chrome.runtime.getContexts({
          contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
        });
        return openDocuments.length;
      }),
    )
    .toBe(0);
});
