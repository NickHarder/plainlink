// P05: when does a URL an extension's redirect rule produced get matched again by its other rules?
import { withExtension, baseManifest, startServer } from "./harness.mjs";
const { server, seen, port } = await startServer();
const rr = (id, params, priority = 1, extraCond = {}) => ({ id, priority, action: { type: "redirect", redirect: { transform: { queryTransform: { removeParams: params } } } }, condition: { resourceTypes: ["main_frame", "sub_frame"], ...extraCond } });
async function run(label, rulesets, dynamic, host, q) {
  const resources = Object.keys(rulesets).map((id) => ({ id, enabled: true, path: `${id}.json` }));
  const files = { "sw.js": "self.p=1;" };
  for (const [id, rules] of Object.entries(rulesets)) files[`${id}.json`] = rules;
  await withExtension(
    { manifest: baseManifest({ permissions: ["declarativeNetRequestWithHostAccess", "declarativeNetRequestFeedback"], host_permissions: ["<all_urls>"], declarative_net_request: { rule_resources: resources } }), files },
    async ({ context, worker }) => {
      if (dynamic.length) await worker.evaluate((addRules) => chrome.declarativeNetRequest.updateDynamicRules({ addRules }), dynamic);
      const page = await context.newPage();
      seen.length = 0;
      await page.goto(`http://${host}:${port}/a?${q}`);
      const m = await worker.evaluate(async () => (await chrome.declarativeNetRequest.getMatchedRules({})).rulesMatchedInfo.map((r) => `${r.rule.rulesetId}#${r.rule.ruleId}`));
      console.log(JSON.stringify({ label, visited: q, serverSaw: seen.filter((s) => s.url !== "/favicon.ico").map((s) => s.url), matched: m }));
    },
  );
}
const q = "utm_source=x&fbclid=y&t=5&id=1";
await run("A same ruleset, same priority", { r: [rr(1, ["utm_source"]), rr(2, ["fbclid"])] }, [], "127.0.0.1", q);
await run("A2 same ruleset, rule 2 priority 2", { r: [rr(1, ["utm_source"]), rr(2, ["fbclid"], 2)] }, [], "127.0.0.1", q);
await run("B two static rulesets", { r1: [rr(1, ["utm_source"])], r2: [rr(2, ["fbclid"])] }, [], "127.0.0.1", q);
await run("C dynamic fbclid + static utm_source", { r: [rr(1, ["utm_source"])] }, [rr(9, ["fbclid"])], "127.0.0.1", q);
await run("D dynamic p5 keep-t over static global", { r: [rr(1, ["utm_source", "fbclid", "t"])] }, [rr(9, ["utm_source", "fbclid"], 5, { requestDomains: ["localhost"] })], "localhost", q);
await run("E static p5 keep-t over static global, same ruleset", { r: [rr(1, ["utm_source", "fbclid", "t"]), rr(2, ["utm_source", "fbclid"], 5, { requestDomains: ["localhost"] })] }, [], "localhost", q);
await run("F dynamic global excluding localhost + dynamic keep-t", { r: [] }, [rr(1, ["utm_source", "fbclid", "t"], 1, { excludedRequestDomains: ["localhost"] }), rr(9, ["utm_source", "fbclid"], 5, { requestDomains: ["localhost"] })], "localhost", q);
await run("F2 same, other host", { r: [] }, [rr(1, ["utm_source", "fbclid", "t"], 1, { excludedRequestDomains: ["localhost"] }), rr(9, ["utm_source", "fbclid"], 5, { requestDomains: ["localhost"] })], "127.0.0.1", q);
server.close();
