/**
 * The welcome page: opened once, when the extension is installed, saying what it does, why it
 * asks for access to every site, and what to do when a site breaks.
 */
import { chromium } from "@playwright/test";

import { TestSetupError } from "../../src/errors.ts";
import { builtExtensionDirectory, expect, test } from "./extension-fixture.ts";

test("[DR-02] installing opens the welcome page, which explains the access it asks for", async ({
  extensionContext,
  backgroundWorker,
}) => {
  expect(backgroundWorker.url()).toMatch(/^chrome-extension:\/\//);
  const welcomeUrl = `chrome-extension://${new URL(backgroundWorker.url()).host}/welcome.html`;
  await expect
    .poll(() => extensionContext.pages().some((openPage) => openPage.url() === welcomeUrl))
    .toBe(true);
  const welcomePage = extensionContext.pages().find((openPage) => openPage.url() === welcomeUrl);
  if (welcomePage === undefined) {
    throw new TestSetupError("The welcome page did not open on install.");
  }
  await expect(welcomePage.getByRole("heading", { level: 1 })).toHaveText("Plainlink is on");
  await expect(welcomePage.getByTestId("why-all-sites")).toContainText("sends nothing anywhere");
  await expect(welcomePage.getByTestId("shortcut")).toContainText("Alt+Shift+C");
  // Chrome hides a new extension under the puzzle-piece menu: the page says how to pin it.
  await expect(welcomePage.getByTestId("pin-step")).toContainText("puzzle-piece");
  await expect(welcomePage.getByTestId("example-after")).toHaveText("https://news.example/story");
});

test("[DR-02] the popup speaks the browser's language: German", async () => {
  const germanContext = await chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    locale: "de-DE",
    args: [
      `--disable-extensions-except=${builtExtensionDirectory}`,
      `--load-extension=${builtExtensionDirectory}`,
      "--lang=de",
      "--no-proxy-server",
    ],
  });
  try {
    const [runningWorker] = germanContext.serviceWorkers();
    const germanWorker = runningWorker ?? (await germanContext.waitForEvent("serviceworker"));
    const popup = await germanContext.newPage();
    await popup.goto(`chrome-extension://${new URL(germanWorker.url()).host}/popup.html`);
    await expect(popup.getByTestId("pause-switch")).toHaveText("Überall pausieren");
    await expect(popup.getByTestId("not-a-web-page")).toHaveText(
      "Plainlink funktioniert nur auf Webseiten.",
    );
    // The core's own sentences are translated too (DV-18 closed on 2026-11-04).
    await popup.goto(
      `chrome-extension://${new URL(germanWorker.url()).host}/popup.html?page=settings`,
    );
    await popup.getByTestId("custom-name-input").fill("id");
    await popup.getByTestId("add-custom-name").click();
    await expect(popup.getByTestId("custom-name-refused")).toHaveText(
      "Viele Websites brauchen id, um zu funktionieren, daher kann es nicht überall entfernt werden.",
    );
  } finally {
    await germanContext.close();
  }
});
