/**
 * Accessibility: axe finds no violation on the popup, the settings page or the welcome page, in
 * light and dark. Every rule axe runs is checked, not only the serious ones.
 */
import AxeBuilder from "@axe-core/playwright";

import { expect, extensionIdOf, tabIdShowing, test } from "./extension-fixture.ts";

for (const colourScheme of ["light", "dark"] as const) {
  test(`[GR-01] the popup on a page with cleanings has no accessibility violation (${colourScheme})`, async ({
    extensionContext,
    backgroundWorker,
  }) => {
    const page = await extensionContext.newPage();
    await page.goto("https://a11y.example/story?utm_source=x&id=1");
    const tabId = await tabIdShowing(backgroundWorker, "https://a11y.example/story?id=1");
    const popup = await extensionContext.newPage();
    await popup.emulateMedia({ colorScheme: colourScheme });
    await popup.goto(
      `chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?tab=${tabId}`,
    );
    await expect(popup.getByTestId("cleaned-link-count")).toBeVisible();
    const axeResults = await new AxeBuilder({ page: popup }).analyze();
    expect(axeResults.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual(
      [],
    );
    await popup.close();
    await page.close();
  });

  test(`[GR-01] the settings page has no accessibility violation (${colourScheme})`, async ({
    extensionContext,
    backgroundWorker,
  }) => {
    const settingsPage = await extensionContext.newPage();
    await settingsPage.emulateMedia({ colorScheme: colourScheme });
    await settingsPage.goto(
      `chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?page=settings`,
    );
    await settingsPage.getByTestId("test-link-input").fill("https://shop.example/p?gclid=x");
    await settingsPage.getByTestId("test-link-button").click();
    await expect(settingsPage.getByTestId("test-link-result")).toBeVisible();
    const axeResults = await new AxeBuilder({ page: settingsPage }).analyze();
    expect(axeResults.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual(
      [],
    );
    await settingsPage.close();
  });

  test(`[GR-01] the welcome page has no accessibility violation (${colourScheme})`, async ({
    extensionContext,
    backgroundWorker,
  }) => {
    const welcomePage = await extensionContext.newPage();
    await welcomePage.emulateMedia({ colorScheme: colourScheme });
    await welcomePage.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/welcome.html`);
    await expect(welcomePage.getByRole("heading", { level: 1 })).toBeVisible();
    const axeResults = await new AxeBuilder({ page: welcomePage }).analyze();
    expect(axeResults.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual(
      [],
    );
    await welcomePage.close();
  });
}

test("[GR-01] a keyboard user keeps focus on the pause switch after pressing it", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const popup = await extensionContext.newPage();
  await popup.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html`);
  await popup.getByTestId("pause-switch").focus();
  await popup.keyboard.press("Enter");
  await expect(popup.getByTestId("paused-notice")).toBeVisible();
  await expect(popup.getByTestId("pause-switch")).toBeFocused();
  await popup.keyboard.press("Enter");
  await expect(popup.getByTestId("paused-notice")).toHaveCount(0);
  await expect(popup.getByTestId("pause-switch")).toBeFocused();
  await popup.close();
});

test("[GR-01] the welcome page ends with the privacy policy and a way to report a problem", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const welcomePage = await extensionContext.newPage();
  await welcomePage.goto(`chrome-extension://${extensionIdOf(backgroundWorker)}/welcome.html`);
  await expect(welcomePage.getByTestId("privacy-link")).toHaveAttribute(
    "href",
    /plainlink\/privacy\.html$/,
  );
  await expect(welcomePage.getByTestId("report-problem")).toHaveAttribute("href", /#plainlink$/);
  await welcomePage.close();
});
