/**
 * Copy additions in Chromium: a page that appends "Read more at …" to a copy has it taken off, and
 * the user's selection is what reaches the clipboard. On a site turned off, the page's copy stays.
 */
import { expect, test, waitForSiteOffRule } from "./extension-fixture.ts";

/** A page that takes over every copy and appends a tracked "Read more" line. */
const hijackingPage = `<!doctype html><title>story</title>
<p id="quote">The council voted 7 to 2 on Tuesday.</p>
<script>
document.addEventListener("copy", (event) => {
  event.preventDefault();
  const selected = String(window.getSelection());
  event.clipboardData.setData("text/plain", selected + "\\n\\nRead more at: https://copy.example/story?utm_source=copy");
  event.clipboardData.setData("text/html", selected + "<br>Read more");
});
</script>`;

/** Open the page, select the quote, copy it with the keyboard, and read the clipboard. */
async function copyTheQuote(
  extensionContext: import("@playwright/test").BrowserContext,
): Promise<string> {
  const page = await extensionContext.newPage();
  await page.route("https://copy.example/**", (route) =>
    route.fulfill({ contentType: "text/html", body: hijackingPage }),
  );
  await page.goto("https://copy.example/story");
  await page.bringToFront();
  await page.waitForTimeout(200);
  await page.evaluate(() => {
    const quote = document.getElementById("quote");
    const range = document.createRange();
    range.selectNodeContents(quote as Node);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
  });
  await page.keyboard.press("ControlOrMeta+C");
  const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
  await page.close();
  return clipboardText;
}

test.beforeEach(async ({ extensionContext }) => {
  await extensionContext.grantPermissions(["clipboard-read", "clipboard-write"]);
});

test("a page's Read more trailer is taken off a copy", async ({ extensionContext }) => {
  expect(await copyTheQuote(extensionContext)).toBe("The council voted 7 to 2 on Tuesday.");
});

test("on a site turned off, the page's copy stays as the page made it", async ({
  extensionContext,
  backgroundWorker,
}) => {
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({ siteSettings: { disabledHosts: ["copy.example"] } });
  });
  await waitForSiteOffRule(backgroundWorker, "copy.example", true);
  expect(await copyTheQuote(extensionContext)).toContain("Read more at");
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({ siteSettings: { disabledHosts: [] } });
  });
});
