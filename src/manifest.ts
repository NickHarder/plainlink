/**
 * The Chrome and Firefox manifests (Manifest V3), built as data so the build writes it and a test can read it.
 * Each permission arrives with the slice that needs it, and tests/manifest.test.ts holds the list
 * to exactly the justified set.
 */

/** The fields of the manifest this project writes. */
export interface ChromeManifest {
  readonly manifest_version: 3;
  readonly default_locale: string;
  readonly name: string;
  readonly version: string;
  readonly description: string;
  readonly permissions: readonly string[];
  readonly host_permissions: readonly string[];
  readonly background: { readonly service_worker: string; readonly type: "module" };
  readonly content_scripts: readonly ContentScriptEntry[];
  readonly action: {
    readonly default_popup: string;
    readonly default_title: string;
    readonly default_icon: Readonly<Record<string, string>>;
  };
  readonly icons: Readonly<Record<string, string>>;
  readonly commands: Readonly<
    Record<
      string,
      { readonly suggested_key: { readonly default: string }; readonly description: string }
    >
  >;
}

/** The icon sizes the stores and the toolbar ask for, in pixels. */
export const iconSizesInPixels: readonly number[] = [16, 32, 48, 128];

/** Each icon size, as the manifest names it, with its file in the build. */
const iconFilesBySize: Readonly<Record<string, string>> = Object.fromEntries(
  iconSizesInPixels.map((sizeInPixels) => [String(sizeInPixels), `icons/icon-${sizeInPixels}.png`]),
);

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
    // The name, the description and the shortcut's text come from the translations
    // (src/i18n/messages.ts), which the build writes into _locales/.
    default_locale: "en",
    name: "__MSG_extensionName__",
    version: extensionVersion,
    description: "__MSG_extensionDescription__",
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
    icons: iconFilesBySize,
    // A suggestion: the browser skips it if another extension holds it, and the user can change it
    // (chrome://extensions/shortcuts; about:addons, "Manage Extension Shortcuts" in Firefox).
    commands: {
      "copy-clean-page-link": {
        suggested_key: { default: "Alt+Shift+C" },
        description: "__MSG_commandCopyPageLink__",
      },
    },
    action: {
      default_popup: "popup.html",
      default_title: "Link Cleaner",
      default_icon: iconFilesBySize,
    },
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

/** The fields of the Firefox manifest that differ from Chrome's. */
export interface FirefoxManifest extends Omit<ChromeManifest, "background"> {
  readonly background: { readonly scripts: readonly string[]; readonly type: "module" };
  readonly browser_specific_settings: {
    readonly gecko: {
      readonly id: string;
      readonly strict_min_version: string;
      readonly data_collection_permissions: { readonly required: readonly string[] };
    };
    readonly gecko_android: { readonly strict_min_version: string };
  };
}

/**
 * The add-on's id on Firefox Add-ons. It is permanent once the add-on is listed: the owner
 * confirms it before the first submission (docs/PLAN.md, Phase 7).
 */
const firefoxAddOnId = "link-cleaner@nickharder.github.io";

/**
 * Build the Firefox manifest for a given version: Chrome's, with the background as an event page,
 * no offscreen document (Firefox has none; the event page copies itself), the add-on id, Firefox
 * 140 as the oldest version, and the declaration that no data is collected
 * (docs/ARCHITECTURE.md, DV-08).
 *
 * @param extensionVersion - The version, from package.json.
 * @returns The manifest, ready to be written as `dist-firefox/manifest.json`.
 */
export function buildFirefoxManifest(extensionVersion: string): FirefoxManifest {
  const chromeManifest = buildChromeManifest(extensionVersion);
  return {
    ...chromeManifest,
    permissions: chromeManifest.permissions.filter((permission) => permission !== "offscreen"),
    background: { scripts: ["background.js"], type: "module" },
    browser_specific_settings: {
      gecko: {
        id: firefoxAddOnId,
        strict_min_version: "140.0",
        data_collection_permissions: { required: ["none"] },
      },
      // Firefox for Android reads `data_collection_permissions` from 142 (web-ext lint); it has
      // no menus or shortcuts, which the background skips there (UC-12).
      gecko_android: { strict_min_version: "142.0" },
    },
  };
}
