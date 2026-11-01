// P01: the DNR and storage limits, and which APIs a MV3 service worker has, read from Chromium itself.
import { withExtension, baseManifest } from "./harness.mjs";
await withExtension(
  {
    manifest: baseManifest({ permissions: ["declarativeNetRequest", "storage", "contextMenus", "offscreen"] }),
    files: { "sw.js": "self.probe = 1;" },
  },
  async ({ context, worker }) => {
    const out = await worker.evaluate(() => {
      const d = chrome.declarativeNetRequest;
      const pick = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === "number"));
      return {
        browser: navigator.userAgent,
        dnr: pick(d),
        sync: pick(chrome.storage.sync),
        local: pick(chrome.storage.local),
        session: pick(chrome.storage.session),
        clipboardInWorker: typeof navigator.clipboard,
        documentInWorker: typeof document,
        offscreen: typeof chrome.offscreen,
        offscreenReasons: chrome.offscreen ? Object.keys(chrome.offscreen.Reason).filter((r) => /CLIP/.test(r)) : null,
        onRuleMatchedDebug: typeof d.onRuleMatchedDebug,
        getMatchedRules: typeof d.getMatchedRules,
      };
    });
    console.log(JSON.stringify(out, null, 1));
  },
);
