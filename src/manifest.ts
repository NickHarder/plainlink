/**
 * The Chrome manifest (Manifest V3), built as data so the build writes it and a test can read it.
 * Other browsers' manifests live on the branch `browsers/firefox-edge` until after the Chrome release.
 * Each permission arrives with the slice that needs it, and tests/manifest.test.ts holds the list
 * to exactly the justified set.
 */

import { linkScannerHosts } from "./rules/link-scanners.ts";

/** The fields of the manifest this project writes. */
export interface ChromeManifest {
  readonly manifest_version: 3;
  readonly minimum_chrome_version: string;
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

/** The oldest Chrome Plainlink runs on, which the bundles are compiled for too. */
export const minimumChromeVersion = "128";

/** The icon sizes the stores and the toolbar ask for, in pixels. */
export const iconSizesInPixels: readonly number[] = [16, 32, 48, 128];

/** Each icon size, as the manifest names it, with its file in the build. */
const iconFilesBySize: Readonly<Record<string, string>> = Object.fromEntries(
  iconSizesInPixels.map((sizeInPixels) => [String(sizeInPixels), `icons/icon-${sizeInPixels}.png`]),
);

/** One content script entry: where it runs, where it stays out, in which frames, and when. */
export interface ContentScriptEntry {
  readonly matches: readonly string[];
  readonly exclude_matches?: readonly string[];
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
    // The first Chrome whose rules can match a response header (AD-10); the newest API used.
    minimum_chrome_version: minimumChromeVersion,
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
    // (chrome://extensions/shortcuts).
    commands: {
      "copy-clean-page-link": {
        suggested_key: { default: "Alt+Shift+L" },
        description: "__MSG_commandCopyPageLink__",
      },
    },
    action: {
      default_popup: "popup.html",
      default_title: "Plainlink",
      default_icon: iconFilesBySize,
    },
    content_scripts: [
      {
        matches: ["http://*/*", "https://*/*"],
        // Keep the general content script out of government/military portals and payment-processor
        // iframes while leaving webmail and ordinary pages covered.
        exclude_matches: [
          "https://*.gov/*",
          "https://*.mil/*",
          "https://js.stripe.com/*",
          "https://hooks.stripe.com/*",
          "https://assets.braintreegateway.com/*",
          "https://checkoutshopper-live.adyen.com/*",
          "https://*.paypal.com/*",
        ],
        js: ["content.js"],
        all_frames: true,
        run_at: "document_start",
      },
      // Only on the public link scanners: asks before a link that works like a password goes in.
      {
        matches: linkScannerHosts.map((scannerHost) => `*://*.${scannerHost}/*`),
        js: ["scanner-guard.js"],
        all_frames: true,
        run_at: "document_start",
      },
    ],
  };
}
