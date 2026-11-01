// P09: does a non-blocking webRequest listener see the URL before and after a DNR removeParams redirect?
// SETTLE_MS=0 navigates at once and shows the start-up race: about half the runs log nothing.
import { withExtension, baseManifest, startServer } from "./harness.mjs";
const { server, port } = await startServer();
const rule = { id: 1, priority: 1, action: { type: "redirect", redirect: { transform: { queryTransform: { removeParams: ["utm_source", "fbclid"] } } } }, condition: { resourceTypes: ["main_frame", "sub_frame"] } };
const sw = `self.log = []; chrome.webRequest.onBeforeRedirect.addListener((d) => self.log.push({ type: d.type, tabId: d.tabId > 0, from: d.url.replace(/^http:\\/\\/[^/]+/, ''), to: d.redirectUrl.replace(/^http:\\/\\/[^/]+/, ''), statusCode: d.statusCode }), { urls: ["<all_urls>"], types: ["main_frame", "sub_frame"] });`;
await withExtension(
  { manifest: baseManifest({ permissions: ["declarativeNetRequestWithHostAccess", "webRequest"], host_permissions: ["<all_urls>"], declarative_net_request: { rule_resources: [{ id: "r", enabled: true, path: "rules.json" }] } }), files: { "sw.js": sw, "rules.json": [rule] } },
  async ({ context, worker }) => {
    const page = await context.newPage();
    await page.waitForTimeout(Number(process.env.SETTLE_MS ?? 1500));
    await page.goto(`http://127.0.0.1:${port}/a?utm_source=x&fbclid=y&id=1`);
    console.log(JSON.stringify(await worker.evaluate(() => self.log)));
  },
);
server.close();
