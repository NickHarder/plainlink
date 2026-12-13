/** The settings page in Chromium: test a link, and manage every setting in one place. */
import { expect, extensionIdOf, test } from "./extension-fixture.ts";

test("[DR-01] Test a link shows the clean link and what was removed", async ({
  extensionContext,
  backgroundWorker,
}) => {
  const settingsPage = await extensionContext.newPage();
  await settingsPage.goto(
    `chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?page=settings`,
  );
  await settingsPage
    .getByTestId("test-link-input")
    .fill("https://shop.example/p?id=7&utm_source=news&fbclid=x");
  await settingsPage.getByTestId("test-link-input").press("Enter");
  await expect(settingsPage.getByTestId("test-link-result")).toHaveText(
    "https://shop.example/p?id=7",
  );
  await expect(settingsPage.getByTestId("test-link-removed")).toContainText("utm_source, fbclid");
  await settingsPage
    .getByTestId("test-link-input")
    .fill("https://www.amazon.com/Kettle/dp/B08N5WRWNW/ref=sr_1_3?th=1");
  await settingsPage.getByTestId("test-link-input").press("Enter");
  await expect(settingsPage.getByTestId("test-link-steps")).toHaveText([
    "Shortened the Amazon product link to just the product.",
  ]);
  await settingsPage.close();
});

test("[DR-03] every site turned off and every kept name can be undone from the settings page", async ({
  extensionContext,
  backgroundWorker,
}) => {
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({
      siteSettings: {
        disabledHosts: ["one.example", "two.example"],
        keptParameters: { "three.example": ["utm_source"] },
        customParameters: [],
      },
    });
  });
  const settingsPage = await extensionContext.newPage();
  await settingsPage.goto(
    `chrome-extension://${extensionIdOf(backgroundWorker)}/popup.html?page=settings`,
  );
  await expect(settingsPage.getByTestId("site-off-entry")).toHaveText([
    "one.example",
    "two.example",
  ]);
  await expect(settingsPage.getByTestId("kept-entry")).toHaveText(["utm_source on three.example"]);
  await settingsPage.getByRole("button", { name: "Turn on: one.example", exact: true }).click();
  await expect(settingsPage.getByTestId("site-off-entry")).toHaveText(["two.example"]);
  await settingsPage
    .getByRole("button", { name: "Remove again: utm_source on three.example", exact: true })
    .click();
  await expect(settingsPage.getByTestId("kept-entry")).toHaveCount(0);
  const storedSettings = await backgroundWorker.evaluate(
    async () => (await chrome.storage.local.get("siteSettings")).siteSettings,
  );
  expect(storedSettings).toEqual({
    disabledHosts: ["two.example"],
    keptParameters: {},
    customParameters: [],
  });
  await backgroundWorker.evaluate(async () => {
    await chrome.storage.local.set({
      siteSettings: { disabledHosts: [], keptParameters: {}, customParameters: [] },
    });
  });
  await settingsPage.close();
});
