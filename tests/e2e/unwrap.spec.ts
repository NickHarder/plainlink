/**
 * EC-06 in Chromium: a wrapped link on a page goes straight to its cleaned target, and the wrapper
 * host never sees the click. A link wrapping `javascript:` is left as it was.
 */
import { expect, pathWithQueryOf, receivedFor, test } from "./extension-fixture.ts";

const wrappedUrl =
  "https://www.google.com/url?q=https%3A%2F%2Fnews.example%2Fstory%3Futm_source%3Dgoogle%26id%3D7&sa=D";
const expectedTarget = "https://news.example/story?id=7";

test.beforeEach(({ backgroundWorker, recordingServer }) => {
  expect(backgroundWorker.url()).toMatch(/^chrome-extension:\/\//);
  recordingServer.receivedRequests.length = 0;
});

test("[DR-04] a clicked wrapped link lands on its cleaned target without the wrapper", async ({
  extensionContext,
  recordingServer,
}) => {
  const page = await extensionContext.newPage();
  await page.goto(`https://links.example/__fixture/link?target=${encodeURIComponent(wrappedUrl)}`);
  await Promise.all([page.waitForURL(expectedTarget), page.click("#tracked-link")]);
  expect(page.url()).toBe(expectedTarget);
  expect(receivedFor(recordingServer, expectedTarget)).toEqual([pathWithQueryOf(expectedTarget)]);
  expect(receivedFor(recordingServer, wrappedUrl)).toEqual([]);
  await page.close();
});

test("[DR-04] the page shows the unwrapped target on hover, before any click", async ({
  extensionContext,
}) => {
  const page = await extensionContext.newPage();
  await page.goto(`https://links.example/__fixture/link?target=${encodeURIComponent(wrappedUrl)}`);
  await expect(page.locator("#tracked-link")).toHaveAttribute("href", expectedTarget);
  await page.close();
});

/** Put a link on a page as X lays one out: the address in pieces, some hidden, and a "…". */
function addLinkOfX(
  pieces: readonly { readonly text: string; readonly isHidden: boolean }[],
): void {
  const link = document.createElement("a");
  link.id = "post-link";
  link.href = "https://t.co/AbC123";
  for (const piece of pieces) {
    const span = document.createElement("span");
    span.textContent = piece.text;
    if (piece.isHidden) span.setAttribute("aria-hidden", "true");
    link.append(span);
  }
  document.body.append(link);
}

const piecesOfX = [
  { text: "https://", isHidden: true },
  { text: "news.example/2026/a-long", isHidden: false },
  { text: "-story?utm_source=x&id=7", isHidden: true },
  { text: "…", isHidden: true },
];

test("[DR-04] on X, a t.co link goes straight to the address its text gives, cleaned", async ({
  extensionContext,
  recordingServer,
}) => {
  const page = await extensionContext.newPage();
  await page.goto("https://x.com/someone");
  await page.evaluate(addLinkOfX, piecesOfX);
  const link = page.locator("#post-link");
  await expect(link).toHaveAttribute("href", "https://news.example/2026/a-long-story?id=7");
  await link.click();
  await page.waitForURL("https://news.example/2026/a-long-story?id=7");
  expect(receivedFor(recordingServer, "https://t.co/AbC123")).toEqual([]);
  await page.close();
});

test("[GR-01] anywhere else, a t.co link's text is not believed", async ({ extensionContext }) => {
  const page = await extensionContext.newPage();
  await page.goto("https://not-x.example/post");
  await page.evaluate(addLinkOfX, piecesOfX);
  await page.locator("#post-link").dispatchEvent("mousedown");
  await expect(page.locator("#post-link")).toHaveAttribute("href", "https://t.co/AbC123");
  await page.close();
});

test("[GR-01] a wrapped javascript: target is left as the page wrote it", async ({
  extensionContext,
}) => {
  const unsafeWrappedUrl = "https://www.google.com/url?q=javascript%3Aalert(document.domain)";
  const page = await extensionContext.newPage();
  await page.goto(
    `https://links.example/__fixture/link?target=${encodeURIComponent(unsafeWrappedUrl)}`,
  );
  await page.locator("#tracked-link").dispatchEvent("mousedown");
  await expect(page.locator("#tracked-link")).toHaveAttribute("href", unsafeWrappedUrl);
  await page.close();
});

test("[DR-04] a wrapped link added after load is unwrapped when pressed", async ({
  extensionContext,
}) => {
  const page = await extensionContext.newPage();
  await page.goto("https://links.example/__fixture/link?target=https%3A%2F%2Fplain.example%2F");
  await page.evaluate((lateWrappedUrl) => {
    const lateLink = document.createElement("a");
    lateLink.id = "late-link";
    lateLink.href = lateWrappedUrl;
    lateLink.textContent = "late";
    document.body.append(lateLink);
  }, wrappedUrl);
  await page.locator("#late-link").dispatchEvent("mousedown");
  await expect(page.locator("#late-link")).toHaveAttribute("href", expectedTarget);
  await page.close();
});
