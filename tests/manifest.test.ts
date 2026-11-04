/** EC-11: the Chrome manifest asks for exactly the permissions each slice justified, and no more. */
import { describe, expect, it } from "vitest";

import { buildChromeManifest, buildFirefoxManifest } from "../src/manifest.ts";

describe("buildChromeManifest", () => {
  const chromeManifest = buildChromeManifest("1.2.3");

  it("[GR-03] asks for exactly the justified permissions", () => {
    expect([...chromeManifest.permissions].sort()).toEqual(
      [
        "clipboardWrite",
        "contextMenus",
        "declarativeNetRequestWithHostAccess",
        "offscreen",
        "storage",
        "webRequest",
      ].sort(),
    );
    expect(chromeManifest.host_permissions).toEqual(["<all_urls>"]);
  });

  it("[GR-03] is Manifest V3 with the package version", () => {
    expect(chromeManifest.manifest_version).toBe(3);
    expect(chromeManifest.version).toBe("1.2.3");
  });

  it("[DR-04] offers Alt+Shift+C to copy the clean link of the page", () => {
    // The description is a message of the translations (src/i18n/messages.ts), since 2026-11-04.
    expect(chromeManifest.commands).toEqual({
      "copy-clean-page-link": {
        suggested_key: { default: "Alt+Shift+C" },
        description: "__MSG_commandCopyPageLink__",
      },
    });
  });

  it("[GR-03] takes its name and description from the translations, English by default", () => {
    expect(chromeManifest.name).toBe("__MSG_extensionName__");
    expect(chromeManifest.description).toBe("__MSG_extensionDescription__");
    expect(chromeManifest.default_locale).toBe("en");
  });

  it("[GR-03] has a popup and a content script on web pages only", () => {
    expect(chromeManifest.action.default_popup).toBe("popup.html");
    expect(chromeManifest.content_scripts[0]?.matches).toEqual(["http://*/*", "https://*/*"]);
  });
});

describe("buildFirefoxManifest", () => {
  const firefoxManifest = buildFirefoxManifest("1.2.3");

  it("[GR-03] declares that it collects no data, as Firefox requires of a new extension", () => {
    expect(firefoxManifest.browser_specific_settings.gecko.data_collection_permissions).toEqual({
      required: ["none"],
    });
  });

  it("[GR-03] has a fixed add-on id and Firefox 140 as its oldest version", () => {
    expect(firefoxManifest.browser_specific_settings.gecko.id).toMatch(/^[\w.-]+@[\w.-]+$/);
    expect(firefoxManifest.browser_specific_settings.gecko.strict_min_version).toBe("140.0");
  });

  it("[GR-03] asks for the Chrome permissions less the offscreen document Firefox lacks", () => {
    expect([...firefoxManifest.permissions].sort()).toEqual(
      [
        "clipboardWrite",
        "contextMenus",
        "declarativeNetRequestWithHostAccess",
        "storage",
        "webRequest",
      ].sort(),
    );
    expect(firefoxManifest.host_permissions).toEqual(["<all_urls>"]);
  });

  it("[GR-03] declares Firefox for Android, from the version that reads its data declaration", () => {
    expect(firefoxManifest.browser_specific_settings.gecko_android).toEqual({
      strict_min_version: "142.0",
    });
  });

  it("[GR-03] runs its background as an event page, since Firefox has no service worker for it", () => {
    expect(firefoxManifest.background).toEqual({ scripts: ["background.js"], type: "module" });
    expect(firefoxManifest.content_scripts).toEqual(buildChromeManifest("1.2.3").content_scripts);
  });
});
