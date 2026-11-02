// P04: a dynamic allow rule as the per-site off switch; a dynamic per-host rule as a parameter
// exemption; what getMatchedRules and webNavigation tell the extension about a cleaned visit.
import { withExtension, baseManifest, startServer } from "./harness.mjs";
const { server, seen, port } = await startServer();
const globalRule = {
  id: 1, priority: 1,
  action: { type: "redirect", redirect: { transform: { queryTransform: { removeParams: ["utm_source", "t"] } } } },
  condition: { resourceTypes: ["main_frame", "sub_frame"] },
};
const sw = `
self.navLog = [];
chrome.webNavigation.onBeforeNavigate.addListener((d) => { if (d.frameId === 0) self.navLog.push(['before', d.url]); });
chrome.webNavigation.onCommitted.addListener((d) => { if (d.frameId === 0) self.navLog.push(['committed', d.url, d.transitionQualifiers]); });
`;
async function scenario(label, perms, fn) {
  await withExtension(
    {
      manifest: baseManifest({ permissions: perms, host_permissions: ["<all_urls>"], declarative_net_request: { rule_resources: [{ id: "r", enabled: true, path: "rules.json" }] } }),
      files: { "sw.js": sw, "rules.json": [globalRule] },
    },
    async (ctx) => fn(label, ctx),
  );
}
const visit = async (page, host, q) => {
  seen.length = 0;
  await page.goto(`http://${host}:${port}/a?${q}`);
  return { host, visited: q, serverSaw: seen.filter((s) => s.url !== "/favicon.ico").map((s) => s.url), addressBar: page.url().split(`:${port}`)[1] };
};
await scenario("switch+exemption", ["declarativeNetRequestWithHostAccess", "declarativeNetRequestFeedback", "webNavigation"], async (label, { context, worker }) => {
  const page = await context.newPage();
  const out = [];
  out.push(["baseline", await visit(page, "127.0.0.1", "utm_source=x&t=5&id=1"), await visit(page, "localhost", "utm_source=x&t=5&id=1")]);
  await worker.evaluate(() => chrome.declarativeNetRequest.updateDynamicRules({ addRules: [{ id: 100, priority: 10, action: { type: "allow" }, condition: { requestDomains: ["localhost"], resourceTypes: ["main_frame", "sub_frame"] } }] }));
  out.push(["site off: localhost", await visit(page, "localhost", "utm_source=x&t=5&id=1"), await visit(page, "127.0.0.1", "utm_source=x&t=5&id=1")]);
  await worker.evaluate(() => chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [100], addRules: [{ id: 101, priority: 5, action: { type: "redirect", redirect: { transform: { queryTransform: { removeParams: ["utm_source"] } } } }, condition: { requestDomains: ["localhost"], resourceTypes: ["main_frame", "sub_frame"] } }] }));
  out.push(["keep t on localhost", await visit(page, "localhost", "utm_source=x&t=5&id=1"), await visit(page, "127.0.0.1", "utm_source=x&t=5&id=1")]);
  const fb = await worker.evaluate(async () => {
    const m = await chrome.declarativeNetRequest.getMatchedRules({});
    return { matched: m.rulesMatchedInfo.map((r) => ({ rule: r.rule, tabId: r.tabId })), keys: Object.keys(m.rulesMatchedInfo[0] ?? {}), debug: typeof chrome.declarativeNetRequest.onRuleMatchedDebug, nav: self.navLog.slice(-4) };
  });
  for (const o of out) console.log(label, JSON.stringify(o));
  console.log(label, "feedback", JSON.stringify(fb));
});
await scenario("no feedback permission", ["declarativeNetRequestWithHostAccess"], async (label, { context, worker }) => {
  const page = await context.newPage();
  await visit(page, "127.0.0.1", "utm_source=x&id=1");
  const r = await worker.evaluate(async () => { try { const m = await chrome.declarativeNetRequest.getMatchedRules({}); return { ok: m.rulesMatchedInfo.length }; } catch (e) { return { error: String(e.message) }; } });
  const badge = await worker.evaluate(async () => { try { await chrome.declarativeNetRequest.setExtensionActionOptions({ displayActionCountAsBadgeText: true }); return "ok"; } catch (e) { return String(e.message); } });
  console.log(label, JSON.stringify({ getMatchedRules: r, setExtensionActionOptions: badge }));
});
server.close();
