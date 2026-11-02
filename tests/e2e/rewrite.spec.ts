/** UC-08, UC-09 in Chromium: Amazon and AMP links on a page point where they really go. */
import { expect, test } from "./extension-fixture.ts";

/** Each case: what it is, the link a page holds, and where it must point after a press. */
const rewrittenLinkCases: readonly (readonly [string, string, string])[] = [
  [
    "an Amazon product link",
    "https://www.amazon.com/Kettle-Name/dp/B08N5WRWNW/ref=sr_1_3?th=1&ref_=ast",
    "https://www.amazon.com/dp/B08N5WRWNW?th=1",
  ],
  [
    "a Google AMP link",
    "https://www.google.com/amp/s/www.news.example/story.amp.html?utm_source=amp",
    "https://www.news.example/story.amp.html",
  ],
];

test.beforeEach(({ backgroundWorker }) => {
  expect(backgroundWorker.url()).toMatch(/^chrome-extension:\/\//);
});

for (const [caseName, linkUrl, expectedHref] of rewrittenLinkCases) {
  test(`[DR-04] ${caseName} on a page points where it really goes`, async ({
    extensionContext,
  }) => {
    const page = await extensionContext.newPage();
    await page.goto(`https://links.example/__fixture/link?target=${encodeURIComponent(linkUrl)}`);
    await page.locator("#tracked-link").dispatchEvent("mousedown");
    await expect(page.locator("#tracked-link")).toHaveAttribute("href", expectedHref);
    await page.close();
  });
}
