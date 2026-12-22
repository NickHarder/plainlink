/** UC-11 in Chromium: export the settings to a file, and import them only after confirming. */
import { readFile } from "node:fs/promises";

import { expect, extensionIdOf, test } from "./extension-fixture.ts";

test("[DR-03] settings export to a file and import back after the user confirms", async ({
  extensionContext,
  backgroundWorker,
}, testInfo) => {
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({
      siteSettings: {
        disabledHosts: ["breaks.example"],
        keptParameters: {},
        customParameters: ["newtracker"],
      },
    });
  });
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html`);
  const [settingsPage] = await Promise.all([
    extensionContext.waitForEvent("page"),
    popup.getByTestId("open-settings-page").click(),
  ]);
  await settingsPage.waitForLoadState();
  expect(settingsPage.url()).toContain("popup.html?page=settings");
  const [download] = await Promise.all([
    settingsPage.waitForEvent("download"),
    settingsPage.getByTestId("export-settings").click(),
  ]);
  const exportedPath = testInfo.outputPath("exported-settings.json");
  await download.saveAs(exportedPath);
  const exportedText = await readFile(exportedPath, "utf8");
  expect(JSON.parse(exportedText).settings.customParameters).toEqual(["newtracker"]);

  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({
      siteSettings: { disabledHosts: [], keptParameters: {}, customParameters: [] },
    });
  });
  await settingsPage.getByTestId("import-settings-file").setInputFiles(exportedPath);
  await expect(settingsPage.getByTestId("import-summary")).toContainText(
    "turned off on breaks.example; no parameter kept; newtracker removed everywhere",
  );
  const beforeConfirming = await backgroundWorker.evaluate(
    async () => (await chrome.storage.local.get("siteSettings")).siteSettings,
  );
  expect(beforeConfirming).toEqual({ disabledHosts: [], keptParameters: {}, customParameters: [] });
  await settingsPage.getByTestId("apply-import").click();
  await expect(settingsPage.getByTestId("import-done")).toHaveText("Your settings were replaced.");
  await expect
    .poll(() =>
      backgroundWorker.evaluate(
        async () => (await chrome.storage.local.get("siteSettings")).siteSettings,
      ),
    )
    .toEqual({
      disabledHosts: ["breaks.example"],
      keptParameters: {},
      customParameters: ["newtracker"],
    });
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({
      siteSettings: { disabledHosts: [], keptParameters: {}, customParameters: [] },
    });
  });
  await settingsPage.close();
  await popup.close();
});

test("[GR-01] a file that is not settings is refused and changes nothing", async ({
  extensionContext,
  backgroundWorker,
}, testInfo) => {
  const popup = await extensionContext.newPage();
  await popup.goto(
    `chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?page=settings`,
  );
  await popup.getByTestId("import-settings-file").setInputFiles({
    name: "not-settings.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"hello":"world"}'),
  });
  await expect(popup.getByTestId("import-refused")).toContainText("not a Plainlink settings file");
  await expect(popup.getByTestId("apply-import")).toHaveCount(0);
  expect(testInfo.status).not.toBe("failed");
  await popup.close();
});

test("[DR-03] the popup links to the public support page to report a problem", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html`);
  await expect(popup.getByTestId("report-problem")).toHaveAttribute(
    "href",
    "https://nickharder.github.io/plot-armor-site/support.html#plainlink",
  );
  await popup.close();
});

test("[DR-03] the popup's foot has the family's links: settings, how it works, privacy, report", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html`);
  // The popup draws itself after it reads storage: read the foot only once it is there.
  await expect(popup.getByTestId("report-problem")).toBeVisible();
  const footTestIds = await popup
    .locator("footer > *")
    .evaluateAll((footItems) =>
      footItems.map((footItem) => (footItem as HTMLElement).dataset.testid),
    );
  expect(footTestIds).toEqual([
    "open-settings-page",
    "how-it-works",
    "privacy-link",
    "report-problem",
  ]);
  await expect(popup.getByTestId("how-it-works")).toHaveAttribute("href", "welcome.html");
  await expect(popup.getByTestId("privacy-link")).toHaveAttribute(
    "href",
    "https://nickharder.github.io/plot-armor-site/plainlink/privacy.html",
  );
  await expect(popup.locator("header.brand img")).toHaveAttribute("src", "icons/icon-32.png");
  await popup.close();
});
