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

  it("[GR-03] has a popup and a content script on web pages only", () => {
    expect(chromeManifest.action.default_popup).toBe("popup.html");
    expect(chromeManifest.content_scripts[0]?.matches).toEqual(["http://*/*", "https://*/*"]);
  });
});
