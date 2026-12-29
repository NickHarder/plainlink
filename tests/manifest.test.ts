/** EC-11: the Chrome manifest asks for exactly the permissions each slice justified, and no more. */
import { describe, expect, it } from "vitest";

import { buildChromeManifest } from "../src/manifest.ts";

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

  it("[DR-04] offers Alt+Shift+L to copy the clean link of the page", () => {
    // The description is a message of the translations (src/i18n/messages.ts), since 2026-11-04.
    expect(chromeManifest.commands).toEqual({
      "copy-clean-page-link": {
        suggested_key: { default: "Alt+Shift+L" },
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

  it("[GR-03] excludes government, military, and payment-processor frames from content.js while keeping webmail", () => {
    const excludeMatches = chromeManifest.content_scripts[0]?.exclude_matches;
    expect(excludeMatches).toEqual([
      "https://*.gov/*",
      "https://*.mil/*",
      "https://js.stripe.com/*",
      "https://hooks.stripe.com/*",
      "https://assets.braintreegateway.com/*",
      "https://checkoutshopper-live.adyen.com/*",
      "https://*.paypal.com/*",
    ]);
    const webmailHosts = [
      "mail.google.com",
      "outlook.live.com",
      "outlook.office.com",
      "mail.yahoo.com",
    ];
    for (const webmailHost of webmailHosts) {
      const isExcluded = (excludeMatches ?? []).some((pattern) => {
        const patternHost = pattern.replace(/^https:\/\//, "").replace(/\/\*$/, "");
        return patternHost.startsWith("*.")
          ? webmailHost === patternHost.slice(2) || webmailHost.endsWith(patternHost.slice(1))
          : webmailHost === patternHost;
      });
      expect(isExcluded).toBe(false);
    }
  });
});
