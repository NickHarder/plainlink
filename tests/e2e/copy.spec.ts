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

test("[DR-04] the popup's button copies this page's clean link", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const page = await extensionContext.newPage();
  await page.goto("https://www.amazon.com/Kettle-Name/dp/B08N5WRWNW/ref=sr_1_3?th=1");
  const tabId = await backgroundWorker.evaluate(async () => {
    const [amazonTab] = await chrome.tabs.query({ url: "https://www.amazon.com/*" });
    return amazonTab?.id ?? -1;
  });
  const popup = await extensionContext.newPage();
  await popup.goto(
    `chrome-extension://${new URL(backgroundWorker.url()).host}/popup.html?tab=${tabId}`,
  );
  await popup.bringToFront();
  await popup.getByTestId("copy-page-link").click();
  await expect(popup.getByTestId("copy-page-link-done")).toBeVisible();
  const clipboardText = await popup.evaluate(() => navigator.clipboard.readText());
  expect(clipboardText).toBe("https://www.amazon.com/dp/B08N5WRWNW?th=1");
  await popup.close();
  await page.close();
});

test("[DR-04] the shortcut on a page that is not a web page shows a refusal, not a check", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const extensionPage = await extensionContext.newPage();
  const extensionPageUrl = `chrome-extension://${new URL(backgroundWorker.url()).host}/popup.html?page=settings`;
  await extensionPage.goto(extensionPageUrl);
  // The extension's own page knows its tab; URL patterns cannot match the extension's scheme.
  const tabId = await extensionPage.evaluate(
    async () => (await chrome.tabs.getCurrent())?.id ?? -1,
  );
  const badgeText = await backgroundWorker.evaluate(async (shortcutTabId) => {
    const shortcutHandler = (
      globalThis as { copyCleanPageLinkForShortcut?: (tabId: number) => Promise<void> }
    ).copyCleanPageLinkForShortcut;
    await shortcutHandler?.(shortcutTabId);
    return chrome.action.getBadgeText({ tabId: shortcutTabId });
  }, tabId);
  expect(badgeText).toBe("!");
  await extensionPage.close();
});

test("[DR-04] Copy clean links on a selection copies the text with every link cleaned", async ({
  extensionContext,
  backgroundWorker,
}) => {
  await backgroundWorker.evaluate(async (selectedText) => {
    const selectionHandler = (
      globalThis as { copyCleanLinksInTextForMenu?: (text: string) => Promise<void> }
    ).copyCleanLinksInTextForMenu;
    if (selectionHandler === undefined) {
      class MissingTestSeamError extends Error {
        override readonly name = "MissingTestSeamError";
      }
      throw new MissingTestSeamError("The background exposes no copyCleanLinksInTextForMenu.");
    }
    await selectionHandler(selectedText);
  }, "Two links: https://a.example/x?utm_source=s and https://b.example/y?fbclid=f");
  const readerPage = await extensionContext.newPage();
  await readerPage.goto("https://reader.example/");
  await readerPage.bringToFront();
  const clipboardText = await readerPage.evaluate(() => navigator.clipboard.readText());
  expect(clipboardText).toBe("Two links: https://a.example/x and https://b.example/y");
  await readerPage.close();
});

test("[DR-04] Copy with clean links keeps the selection's line breaks, read from the page", async ({
  extensionContext,
  backgroundWorker,
}) => {
  await extensionContext.grantPermissions(["clipboard-read", "clipboard-write"]);
  const page = await extensionContext.newPage();
  await page.goto("https://lines.example/__fixture/link?target=https%3A%2F%2Fplain.example%2F");
  await page.evaluate(() => {
    const block = document.createElement("pre");
    block.id = "selected-block";
    block.textContent =
      "First: https://a.example/x?utm_source=s\nSecond: https://b.example/y?fbclid=f";
    document.body.append(block);
    const range = document.createRange();
    range.selectNodeContents(block);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  });
  const tabId = await backgroundWorker.evaluate(async () => {
    const [linesTab] = await chrome.tabs.query({ url: "https://lines.example/*" });
    return linesTab?.id ?? -1;
  });
  await backgroundWorker.evaluate(
    async ({ selectionTabId, flattenedText }) => {
      const selectionHandler = (
        globalThis as {
          copySelectionWithCleanLinksForMenu?: (
            tabId: number,
            frameId: number,
            menuSelectionText: string,
          ) => Promise<void>;
        }
      ).copySelectionWithCleanLinksForMenu;
      if (selectionHandler === undefined) {
        class MissingTestSeamError extends Error {
          override readonly name = "MissingTestSeamError";
        }
        throw new MissingTestSeamError(
          "The background exposes no copySelectionWithCleanLinksForMenu.",
        );
      }
      await selectionHandler(selectionTabId, 0, flattenedText);
    },
    {
      selectionTabId: tabId,
      flattenedText: "First: https://a.example/x?utm_source=s Second: https://b.example/y?fbclid=f",
    },
  );
  await page.bringToFront();
  const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboardText).toBe("First: https://a.example/x\nSecond: https://b.example/y");
  await page.close();
});

test("[DR-04] the check after a copy stays its two seconds, even when the count is refreshed", async ({
  extensionContext,
  backgroundWorker,
}) => {
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({ preferences: { isPaused: false, showsCountOnButton: true } });
  });
  const page = await extensionContext.newPage();
  await page.goto("https://check.example/a?utm_source=x");
  const tabId = await backgroundWorker.evaluate(async () => {
    const [checkTab] = await chrome.tabs.query({ url: "https://check.example/*" });
    return checkTab?.id ?? -1;
  });
  const badgeOf = () =>
    backgroundWorker.evaluate(
      (badgeTabId) => chrome.action.getBadgeText({ tabId: badgeTabId }),
      tabId,
    );
  await backgroundWorker.evaluate(async (shortcutTabId) => {
    const shortcutHandler = (
      globalThis as { copyCleanPageLinkForShortcut?: (tabId: number) => Promise<void> }
    ).copyCleanPageLinkForShortcut;
    await shortcutHandler?.(shortcutTabId);
  }, tabId);
  await page.goto("https://check.example/b?gclid=y");
  expect(await badgeOf()).toBe("✓");
  await expect.poll(badgeOf, { timeout: 5_000 }).toBe("2");
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({ preferences: { isPaused: false, showsCountOnButton: false } });
  });
  await page.close();
});

test("[DR-04] every one of many copies reaches the clipboard, and nothing stays open after", async ({
  extensionContext,
  backgroundWorker,
}) => {
  await extensionContext.grantPermissions(["clipboard-read", "clipboard-write"]);
  const readerPage = await extensionContext.newPage();
  await readerPage.goto("https://reader.example/");
  await readerPage.bringToFront();
  for (let copyNumber = 1; copyNumber <= 25; copyNumber += 1) {
    await backgroundWorker.evaluate(async (linkUrl) => {
      await (
        globalThis as { copyCleanLinkForMenu?: (url: string) => Promise<void> }
      ).copyCleanLinkForMenu?.(linkUrl);
    }, `https://many.example/${copyNumber}?utm_source=x`);
    // The browser finishes a copy a moment after it reports it done.
    await expect
      .poll(() => readerPage.evaluate(() => navigator.clipboard.readText()), { timeout: 1_000 })
      .toBe(`https://many.example/${copyNumber}`);
  }
  await expect
    .poll(() =>
      backgroundWorker.evaluate(
        async () =>
          (
            await chrome.runtime.getContexts({
              contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
            })
          ).length,
      ),
    )
    .toBe(0);
  await readerPage.close();
});
