/** The popup and the settings page as a person uses them: words, keys, focus, and both open at once. */
import type { BrowserContext, Page, Worker } from "@playwright/test";

import { expect, extensionIdOf, tabIdShowing, test } from "./extension-fixture.ts";

test.afterEach(async ({ backgroundWorker }) => {
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.remove(["siteSettings", "preferences"]);
  });
});

/** Open the popup for the tab showing an address. */
async function popupFor(
  extensionContext: BrowserContext,
  backgroundWorker: Worker,
  shownUrl: string,
): Promise<Page> {
  const tabId = await tabIdShowing(backgroundWorker, shownUrl);
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?tab=${tabId}`);
  return popup;
}

/** Open the settings page. */
async function openSettingsPage(
  extensionContext: BrowserContext,
  backgroundWorker: Worker,
): Promise<Page> {
  const settingsPage = await extensionContext.newPage();
  await settingsPage.goto(
    `chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?page=settings`,
  );
  return settingsPage;
}

test("[DR-02] one link is one link, none says so in words, and each name says whose it is", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const page = await extensionContext.newPage();
  await page.goto("https://quiet.example/a");
  const popup = await popupFor(extensionContext, backgroundWorker, "https://quiet.example/a");
  await expect(popup.getByTestId("nothing-cleaned")).toContainText("No tracking found");
  await expect(popup.getByTestId("cleaned-link-count")).toHaveCount(0);

  // The popup stays open: a link cleaned on its tab shows without opening it again.
  await page.goto("https://quiet.example/b?utm_source=x&fbclid=y");
  await expect(popup.getByText("1 link cleaned on this tab", { exact: true })).toBeVisible();
  await expect(popup.getByTestId("removed-name-owner")).toHaveText(["Campaign tag", "Facebook"]);
  await page.goto("https://quiet.example/c?utm_source=x");
  await expect(popup.getByText("2 links cleaned on this tab", { exact: true })).toBeVisible();
  await popup.close();
  await page.close();
});

test("[DR-04] the copy button says how it went, keeps the focus, and copies again", async ({
  extensionContext,
  backgroundWorker,
}) => {
  await extensionContext.grantPermissions(["clipboard-read", "clipboard-write"]);
  const page = await extensionContext.newPage();
  await page.goto("https://copy-again.example/a?id=1");
  const popup = await popupFor(
    extensionContext,
    backgroundWorker,
    "https://copy-again.example/a?id=1",
  );
  const copyButton = popup.getByTestId("copy-page-link");
  await copyButton.focus();
  await popup.keyboard.press("Enter");
  await expect(copyButton).toHaveText("Copied.");
  await expect(popup.getByRole("status")).toHaveText("Copied.");
  await expect(copyButton).toBeFocused();
  await expect(copyButton).toHaveText("Copy clean link of this page", { timeout: 5_000 });
  await popup.keyboard.press("Enter");
  await expect(copyButton).toHaveText("Copied.");
  await popup.close();
  await page.close();
});

test("[DR-04] with the popup open, the copy button follows the tab to its next page", async ({
  extensionContext,
  backgroundWorker,
}) => {
  await extensionContext.grantPermissions(["clipboard-read", "clipboard-write"]);
  const page = await extensionContext.newPage();
  await page.goto("https://copy-next.example/a?id=1");
  const popup = await popupFor(
    extensionContext,
    backgroundWorker,
    "https://copy-next.example/a?id=1",
  );
  const copyButton = popup.getByTestId("copy-page-link");
  await expect(copyButton).toBeVisible();
  await page.goto("https://copy-next.example/b?id=2");
  await expect(async () => {
    await copyButton.click();
    expect(await popup.evaluate(() => navigator.clipboard.readText())).toBe(
      "https://copy-next.example/b?id=2",
    );
  }).toPass({ timeout: 5_000 });
  await popup.close();
  await page.close();
});

test("[DR-03] turning off www.shop.example turns off the whole site, and says to reopen the link", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const page = await extensionContext.newPage();
  await page.goto("https://www.whole.example/a?utm_source=x");
  const popup = await popupFor(extensionContext, backgroundWorker, "https://www.whole.example/a");
  await popup.getByRole("button", { name: "Turn off for whole.example" }).click();
  await expect(popup.getByTestId("site-off")).toHaveText("Off on whole.example.");
  await expect(popup.getByTestId("reopen-hint")).toBeVisible();
  await expect
    .poll(async () => {
      await page.goto("https://checkout.whole.example/pay?utm_source=x");
      return page.url();
    })
    .toBe("https://checkout.whole.example/pay?utm_source=x");
  await popup.close();
  await page.close();
});

test("[DR-03] a name kept on a whole site shows on its subdomain, and can be dropped there", async ({
  extensionContext,
  backgroundWorker,
}) => {
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({
      siteSettings: { disabledHosts: [], keptParameters: { "kept.example": ["utm_id"] } },
    });
  });
  const page = await extensionContext.newPage();
  await page.goto("https://www.kept.example/a");
  const popup = await popupFor(extensionContext, backgroundWorker, "https://www.kept.example/a");
  await expect(popup.getByTestId("kept-name")).toHaveText(["utm_id"]);
  await popup.getByTestId("drop-kept-name").click();
  await expect(popup.getByTestId("kept-name")).toHaveCount(0);
  await popup.close();
  await page.close();
});

test("[DR-03] the popup and the settings page, open together, keep each other's changes and typed words", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const page = await extensionContext.newPage();
  await page.goto("https://together.example/a");
  const settingsPage = await openSettingsPage(extensionContext, backgroundWorker);
  const popup = await popupFor(extensionContext, backgroundWorker, "https://together.example/a");
  await settingsPage.getByTestId("custom-name-input").fill("half_typed");
  await popup.getByTestId("site-switch").click();
  await expect(settingsPage.getByTestId("site-off-entry")).toHaveText(["together.example"]);
  await expect(settingsPage.getByTestId("custom-name-input")).toHaveValue("half_typed");
  await settingsPage.getByTestId("custom-name-input").press("Enter");
  await expect(settingsPage.getByTestId("custom-name")).toHaveText(["half_typed"]);
  await expect(settingsPage.getByTestId("custom-name-input")).toHaveValue("");
  await expect(settingsPage.getByTestId("site-off-entry")).toHaveText(["together.example"]);
  await popup.close();
  await settingsPage.close();
  await page.close();
});

test("[DR-01] Enter tests a pasted link, and a screen reader hears the result", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const settingsPage = await openSettingsPage(extensionContext, backgroundWorker);
  await settingsPage.getByTestId("test-link-input").fill("https://a.example/?fbclid=1");
  await settingsPage.getByTestId("test-link-input").press("Enter");
  await expect(settingsPage.getByTestId("test-link-result")).toHaveText("https://a.example/");
  await expect(settingsPage.getByRole("status")).toContainText("Removed: fbclid.");
  await settingsPage.getByTestId("test-link-input").fill("not a link");
  await settingsPage.getByTestId("test-link-input").press("Enter");
  await expect(settingsPage.getByRole("status")).toContainText("not a web link");
  await settingsPage.close();
});

test("[DR-03] nothing in the popup runs past its edge, with a name kept on a site with a long name", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const page = await extensionContext.newPage();
  const shownUrl = "https://www.a-long-shop-name-for-testing.example/a";
  await page.goto(`${shownUrl}?utm_source_platform=x&fbclid=y`);
  const popup = await popupFor(extensionContext, backgroundWorker, shownUrl);
  await popup.setViewportSize({ width: 320, height: 600 });
  await popup.getByTestId("keep-name").first().click();
  await expect(popup.getByTestId("kept-name")).toHaveCount(1);
  await expect(popup.getByTestId("reopen-hint")).toHaveCount(1);
  const isWiderThanItself = await popup.evaluate(() =>
    [...document.querySelectorAll("li button, li, .paid-links")].some(
      (element) => element.scrollWidth > element.clientWidth + 1,
    ),
  );
  expect(isWiderThanItself).toBe(false);
  await popup.close();
  await page.close();
});

test("[DR-03] a site that redirects without end can be turned off from the browser's error page", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const page = await extensionContext.newPage();
  // The site adds its tracker at a new address each time, so no page is seen to come back.
  await expect(page.goto("https://maze.example/p")).rejects.toThrow("ERR_TOO_MANY_REDIRECTS");
  // The error page takes the tab over a moment after the load fails.
  await expect
    .poll(() =>
      backgroundWorker.evaluate(
        async () => (await chrome.tabs.query({ url: "*://maze.example/*" })).length,
      ),
    )
    .toBe(1);
  const popup = await popupFor(extensionContext, backgroundWorker, "https://maze.example/*");
  await expect(popup.getByTestId("stuck")).toContainText("maze.example puts its tracker back");
  await popup.getByRole("button", { name: "Turn off for maze.example" }).click();
  await expect(popup.getByTestId("site-off")).toBeVisible();
  await expect
    .poll(async () => {
      await page.goto("https://maze.example/p").catch(() => undefined);
      return page.url();
    })
    .toBe("https://maze.example/px?utm_source=loop");
  await popup.close();
  await page.close();
});

for (const insistingHost of ["loop.example", "script-loop.example"]) {
  test(`[DR-03] ${insistingHost} puts its tracker back each time, and loads by itself in this tab only`, async ({
    extensionContext,
    backgroundWorker,
  }) => {
    const trackedAddress = `https://${insistingHost}/p?utm_source=loop`;
    const readTotal = () =>
      backgroundWorker.evaluate(
        async () =>
          (await chrome.storage.local.get("lifetimeCleanedCount")).lifetimeCleanedCount ?? 0,
      );
    const totalBefore = await readTotal();
    const page = await extensionContext.newPage();
    await page.goto(`https://${insistingHost}/p`, { waitUntil: "commit" }).catch(() => undefined);
    await expect(page.locator("body")).toHaveText("ok");
    expect(page.url()).toBe(trackedAddress);

    const popup = await popupFor(extensionContext, backgroundWorker, trackedAddress);
    await expect(popup.getByTestId("let-through")).toContainText(
      `${insistingHost} does not load without its tracker`,
    );
    await expect(popup.getByTestId("site-switch")).toBeVisible();
    await popup.close();
    // What was let through is not counted as cleaned.
    await expect.poll(readTotal).toBe(totalBefore);

    // Any other site is cleaned in this tab as ever.
    await page.goto("https://quiet.example/after?utm_source=x");
    expect(page.url()).toBe("https://quiet.example/after");

    // Nothing outlives the tab.
    await page.close();
    await expect
      .poll(() =>
        backgroundWorker.evaluate(
          async () => (await chrome.declarativeNetRequest.getSessionRules()).length,
        ),
      )
      .toBe(0);
  });
}
