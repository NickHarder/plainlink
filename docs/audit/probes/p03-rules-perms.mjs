// P03: (a) one rule per param: does a URL with two tracked params lose both, and in how many redirects;
// (b) one rule carrying 1,000 param names; (c) which permission set lets a redirect rule act.
import { withExtension, baseManifest, startServer } from "./harness.mjs";
const { server, seen, port } = await startServer();
const redirectRule = (id, params, priority = 1) => ({
  id, priority,
  action: { type: "redirect", redirect: { transform: { queryTransform: { removeParams: params } } } },
  condition: { resourceTypes: ["main_frame", "sub_frame"] },
});
async function run(label, manifestExtra, rules, visits) {
  await withExtension(
    {
      manifest: baseManifest({ ...manifestExtra, declarative_net_request: { rule_resources: [{ id: "r", enabled: true, path: "rules.json" }] } }),
      files: { "sw.js": "self.probe=1;", "rules.json": rules },
    },
    async ({ context, worker }) => {
      const enabled = await worker.evaluate(async () => {
        const ids = await chrome.declarativeNetRequest.getEnabledRulesets();
        return ids;
      });
      const page = await context.newPage();
      for (const v of visits) {
        seen.length = 0;
        const responses = [];
        page.on("response", (r) => responses.push(r.status()));
        await page.goto(`http://127.0.0.1:${port}${v}`);
        page.removeAllListeners("response");
        console.log(JSON.stringify({ label, enabledRulesets: enabled, visited: v, serverSaw: seen.filter((s) => s.url !== "/favicon.ico").map((s) => s.url), addressBar: page.url().replace(`http://127.0.0.1:${port}`, "") }));
      }
    },
  );
}
const withHost = { permissions: ["declarativeNetRequestWithHostAccess"], host_permissions: ["<all_urls>"] };
await run("a: one rule per param", withHost, [redirectRule(1, ["utm_source"]), redirectRule(2, ["fbclid"])], ["/a?utm_source=x&fbclid=y&id=1"]);
const many = Array.from({ length: 1000 }, (_, i) => `p${i}`).concat(["utm_source"]);
await run("b: one rule, 1001 names", withHost, [redirectRule(1, many)], ["/a?p999=1&utm_source=x&id=1"]);
await run("c1: declarativeNetRequest, no host permission", { permissions: ["declarativeNetRequest"] }, [redirectRule(1, ["utm_source"])], ["/a?utm_source=x&id=1"]);
await run("c2: declarativeNetRequestWithHostAccess, no host permission", { permissions: ["declarativeNetRequestWithHostAccess"] }, [redirectRule(1, ["utm_source"])], ["/a?utm_source=x&id=1"]);
await run("c3: declarativeNetRequest + <all_urls>", { permissions: ["declarativeNetRequest"], host_permissions: ["<all_urls>"] }, [redirectRule(1, ["utm_source"])], ["/a?utm_source=x&id=1"]);
await run("c4: WithHostAccess + <all_urls>", withHost, [redirectRule(1, ["utm_source"])], ["/a?utm_source=x&id=1"]);
await run("c5: WithHostAccess + one host only", { permissions: ["declarativeNetRequestWithHostAccess"], host_permissions: ["http://localhost/*"] }, [redirectRule(1, ["utm_source"])], ["/a?utm_source=x&id=1"]);
server.close();
