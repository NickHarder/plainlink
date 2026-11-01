/**
 * The Chrome manifest (Manifest V3), built as data so the build writes it and a test can read it.
 * Permissions are the tracer bullet's only: each later one arrives with the slice that needs it.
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
    permissions: ["declarativeNetRequestWithHostAccess"],
    host_permissions: ["<all_urls>"],
    background: { service_worker: "background.js", type: "module" },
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
