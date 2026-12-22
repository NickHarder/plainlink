/**
 * The guard on public link scanners, in Chromium: a pasted link that works like a password is held
 * back before the page sees it, and goes in only as the user chooses.
 */
import AxeBuilder from "@axe-core/playwright";
import type { BrowserContext, Page } from "@playwright/test";

import { expect, test } from "./extension-fixture.ts";

const madeUpKey = "a1b2".repeat(5);
const resetLink = `https://bank.example/reset?token=${madeUpKey}`;

/** A scanner that takes a link the moment it is pasted, its field in a shadow root as some have. */
const scannerPage = `<!doctype html><html lang="en"><title>Scanner</title><main><h1>Scan a link</h1>
<div id="host"></div></main><script>
  window.pagePastes = [];
  const root = document.getElementById("host").attachShadow({ mode: "open" });
  root.innerHTML = '<input id="field" aria-label="Link">';
  root.getElementById("field").addEventListener("input", (e) => { window.heard = e.target.value; });
  window.addEventListener("paste", (e) => window.pagePastes.push(e.clipboardData.getData("text/plain")), true);
</script>`;

/** Open the made-up page at a scanner's address, with its field focused. */
async function openScanner(
  extensionContext: BrowserContext,
  address = "https://urlscan.io/",
): Promise<Page> {
  await extensionContext.grantPermissions(["clipboard-read", "clipboard-write"]);
  const page = await extensionContext.newPage();
  await page.route(address, (route) =>
    route.fulfill({ contentType: "text/html", body: scannerPage }),
  );
  await page.goto(address);
  await page.bringToFront();
  return page;
}

/** Paste text into the page's field, from the clipboard, by the keyboard. */
async function paste(page: Page, text: string): Promise<void> {
  await page.evaluate((textToCopy) => navigator.clipboard.writeText(textToCopy), text);
  await page.locator("#field").focus();
  await page.keyboard.press("ControlOrMeta+V");
}

/** What the page's own handlers were told. */
async function heardByPage(page: Page): Promise<unknown> {
  return page.evaluate(() => {
    const pageWindow = window as unknown as { pagePastes: string[]; heard?: string };
    return { pastes: pageWindow.pagePastes, typed: pageWindow.heard ?? "" };
  });
}

test.beforeEach(({ backgroundWorker }) => {
  expect(backgroundWorker.url()).toMatch(/^chrome-extension:\/\//);
});

test("holds a reset link back, and puts in only the site when asked", async ({
  extensionContext,
}) => {
  const page = await openScanner(extensionContext);
  await paste(page, resetLink);
  const question = page.getByRole("dialog", { name: "This link may work like a password" });
  await expect(question).toContainText("urlscan.io");
  await expect(question).toContainText("token=…");
  expect(await question.textContent()).not.toContain(madeUpKey);
  expect(await heardByPage(page)).toEqual({ pastes: [], typed: "" });
  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(accessibility.violations).toEqual([]);
  await page.keyboard.press("Enter");
  await expect(question).toHaveCount(0);
  await expect(page.locator("#field")).toHaveValue("https://bank.example/");
  expect(await heardByPage(page)).toEqual({ pastes: [], typed: "https://bank.example/" });
  await page.close();
});

test("does not let the page answer its question", async ({ extensionContext }) => {
  const page = await openScanner(extensionContext);
  await paste(page, resetLink);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.evaluate(() => {
    const question = document.querySelector("plainlink-question");
    question?.shadowRoot
      ?.querySelector<HTMLButtonElement>('button[data-choice="whole-link"]')
      ?.click();
  });
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await heardByPage(page)).toEqual({ pastes: [], typed: "" });
  await page.close();
});

test("puts in the whole link, or nothing, when asked", async ({ extensionContext }) => {
  const page = await openScanner(extensionContext, "https://www.virustotal.com/gui/home/url");
  await paste(page, resetLink);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("#field")).toHaveValue("");
  await paste(page, resetLink);
  await page.getByRole("button", { name: "Put in the whole link" }).click();
  await expect(page.locator("#field")).toHaveValue(resetLink);
  await page.close();
});

test("lets an ordinary link in, and asks nowhere but on a scanner", async ({
  extensionContext,
}) => {
  const scanner = await openScanner(extensionContext);
  await paste(scanner, "https://shop.example/kettles?page=2");
  await expect(scanner.locator("#field")).toHaveValue("https://shop.example/kettles?page=2");
  await scanner.close();
  const mail = await openScanner(extensionContext, "https://mail.example/");
  await paste(mail, resetLink);
  await expect(mail.locator("#field")).toHaveValue(resetLink);
  await expect(mail.getByRole("dialog")).toHaveCount(0);
  await mail.close();
});

test("asks nothing while Plainlink is paused", async ({ extensionContext, backgroundWorker }) => {
  const page = await openScanner(extensionContext);
  await backgroundWorker.evaluate(() =>
    chrome.storage.local.set({ preferences: { isPaused: true } }),
  );
  await page.waitForTimeout(300);
  await paste(page, resetLink);
  await expect(page.locator("#field")).toHaveValue(resetLink);
  await backgroundWorker.evaluate(() => chrome.storage.local.remove("preferences"));
  await page.close();
});
