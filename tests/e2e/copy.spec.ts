/**
 * EC-10 in Chromium: "Copy clean link" puts the unwrapped, cleaned link on the clipboard, even on
 * a site turned off. It calls the handler the menu item calls; the browser's own menu cannot be
 * clicked from a test.
 */
import { expect, test, waitForSiteOffRule } from "./extension-fixture.ts";

/** Ask the background to run the menu's handler on a link, then read the clipboard from a page. */
async function copyThroughTheMenuHandler(
  extensionContext: import("@playwright/test").BrowserContext,
  backgroundWorker: import("@playwright/test").Worker,
  linkUrl: string,
): Promise<string> {
  await backgroundWorker.evaluate(async (linkToCopy) => {
    const copyHandler = (globalThis as { copyCleanLinkForMenu?: (link: string) => Promise<void> })
      .copyCleanLinkForMenu;
    if (copyHandler === undefined) {
      // The callback runs in the extension's worker, so its error class is defined here.
      class MissingTestSeamError extends Error {
        override readonly name = "MissingTestSeamError";
      }
      throw new MissingTestSeamError(
        "The background exposes no copyCleanLinkForMenu; rebuild dist/.",
      );
    }
    await copyHandler(linkToCopy);
  }, linkUrl);
  const readerPage = await extensionContext.newPage();
  await readerPage.goto("https://reader.example/");
  await readerPage.bringToFront();
  const clipboardText = await readerPage.evaluate(() => navigator.clipboard.readText());
  await readerPage.close();
  return clipboardText;
}

test.beforeEach(async ({ extensionContext }) => {
  await extensionContext.grantPermissions(["clipboard-read", "clipboard-write"]);
});

test("[DR-04] Copy clean link copies the link without its tracking", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const copiedText = await copyThroughTheMenuHandler(
    extensionContext,
    backgroundWorker,
    "https://shop.example/p?id=7&utm_source=news&fbclid=x",
  );
  expect(copiedText).toBe("https://shop.example/p?id=7");
});

test("[DR-04] Copy clean link unwraps a redirect wrapper first", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const copiedText = await copyThroughTheMenuHandler(
    extensionContext,
    backgroundWorker,
    "https://l.facebook.com/l.php?u=https%3A%2F%2Fshop.example%2Fitem%3Ffbclid%3DIwAR0%26color%3Dred",
  );
  expect(copiedText).toBe("https://shop.example/item?color=red");
});

test("[DR-04] Copy clean link still cleans on a site turned off", async ({
  extensionContext,
  backgroundWorker,
}) => {
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({ siteSettings: { disabledHosts: ["shop.example"] } });
  });
  await waitForSiteOffRule(backgroundWorker, "shop.example", true);
  const copiedText = await copyThroughTheMenuHandler(
    extensionContext,
    backgroundWorker,
    "https://shop.example/p?utm_source=news",
  );
  expect(copiedText).toBe("https://shop.example/p");
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({ siteSettings: { disabledHosts: [] } });
  });
  await waitForSiteOffRule(backgroundWorker, "shop.example", false);
});

test("[DR-04] Copy clean link cuts an Amazon product link to /dp/<id>", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const copiedText = await copyThroughTheMenuHandler(
    extensionContext,
    backgroundWorker,
    "https://www.amazon.com/Kettle-Name/dp/B08N5WRWNW/ref=sr_1_3?th=1&ref_=ast",
  );
  expect(copiedText).toBe("https://www.amazon.com/dp/B08N5WRWNW?th=1");
});

test("[DR-04] the shortcut copies this page's clean link and shows a check on the button", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const page = await extensionContext.newPage();
  await page.goto("https://www.amazon.com/Kettle-Name/dp/B08N5WRWNW/ref=sr_1_3?th=1");
  await page.bringToFront();
  const tabId = await backgroundWorker.evaluate(async () => {
    const [activeTab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return activeTab?.id ?? -1;
  });
  const badgeText = await backgroundWorker.evaluate(async (shortcutTabId) => {
    const shortcutHandler = (
      globalThis as { copyCleanPageLinkForShortcut?: (tabId: number) => Promise<void> }
    ).copyCleanPageLinkForShortcut;
    if (shortcutHandler === undefined) {
      class MissingTestSeamError extends Error {
        override readonly name = "MissingTestSeamError";
      }
      throw new MissingTestSeamError("The background exposes no copyCleanPageLinkForShortcut.");
    }
    await shortcutHandler(shortcutTabId);
    return chrome.action.getBadgeText({ tabId: shortcutTabId });
  }, tabId);
  expect(badgeText).toBe("✓");
  const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboardText).toBe("https://www.amazon.com/dp/B08N5WRWNW?th=1");
  await page.close();
});
