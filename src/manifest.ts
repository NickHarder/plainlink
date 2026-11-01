/**
 * The Chrome manifest (Manifest V3), built as data so the build writes it and a test can read it.
 * Each permission arrives with the slice that needs it, and tests/manifest.test.ts holds the list
 * to exactly the justified set.
 */

/** The fields of the manifest this project writes. */
export interface ChromeManifest {
  readonly manifest_version: 3;
  readonly name: string;
  readonly version: string;
  readonly description: string;
  readonly permissions: readonly string[];
  readonly host_permissions: readonly string[];
  readonly background: { readonly service_worker: string; readonly type: "module" };
  readonly content_scripts: readonly ContentScriptEntry[];
  readonly action: { readonly default_popup: string; readonly default_title: string };
}

/** One content script entry: where it runs, in which frames, and when. */
export interface ContentScriptEntry {
  readonly matches: readonly string[];
  readonly js: readonly string[];
  readonly all_frames: boolean;
  readonly run_at: "document_start" | "document_end" | "document_idle";
}

/**
 * Build the Chrome manifest for a given version.
 *
 * @param extensionVersion - The version, from package.json.
 * @returns The manifest, ready to be written as `dist/manifest.json`.
 */
export function buildChromeManifest(extensionVersion: string): ChromeManifest {
  return {
    manifest_version: 3,
    name: "Link Cleaner",
    version: extensionVersion,
    description: "Removes tracking from links automatically. Nothing leaves your machine.",
    // Each permission, and why: rewriting navigations (declarativeNetRequestWithHostAccess); seeing
    // the browser's own redirect for the popup's list (webRequest, AD-05); the menu item
    // (contextMenus); settings and the tally (storage); the clipboard (offscreen, clipboardWrite,
    // AD-06). Phase 7 justifies each to the stores.
    permissions: [
      "declarativeNetRequestWithHostAccess",
      "webRequest",
      "contextMenus",
      "storage",
      "offscreen",
      "clipboardWrite",
    ],
    host_permissions: ["<all_urls>"],
    background: { service_worker: "background.js", type: "module" },
    action: { default_popup: "popup.html", default_title: "Link Cleaner" },
    content_scripts: [
      {
        matches: ["http://*/*", "https://*/*"],
        js: ["content.js"],
        all_frames: true,
        run_at: "document_start",
      },
    ],
  };
}
