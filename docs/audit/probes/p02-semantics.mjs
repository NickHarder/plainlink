// P02: what removeParams matches (exact names, case, encoding, wildcards) and whether the rest of the
// URL reaches the server byte for byte.
import { withExtension, baseManifest, startServer } from "./harness.mjs";
const rule = {
  id: 1, priority: 1,
  action: { type: "redirect", redirect: { transform: { queryTransform: { removeParams: ["utm_source", "utm_*", "fbclid"] } } } },
  condition: { resourceTypes: ["main_frame", "sub_frame"] },
};
const { server, seen, port } = await startServer();
const cases = [
  "/a?utm_source=x&id=7",
  "/a?utm_medium=x&id=7",
  "/a?UTM_SOURCE=x&id=7",
  "/a?utm%5Fsource=x&id=7",
  "/a?utm_source=a&utm_source=b&id=1",
  "/a?q=a+b&x=%2F%3F%26&e=&f&utm_source=x&z=%E2%82%AC",
  "/a?utm_source=x#frag",
  "/a?next=%2Fb%3Futm_source%3Dx&id=2",
  "/a?utm_source",
  "/a?id=1&fbclid=abc;k=v",
  "/a?utm_source=x",
  "/a;utm_source=x?id=1",
];
await withExtension(
  {
    manifest: baseManifest({
      permissions: ["declarativeNetRequestWithHostAccess"],
      host_permissions: ["<all_urls>"],
      declarative_net_request: { rule_resources: [{ id: "r", enabled: true, path: "rules.json" }] },
    }),
    files: { "sw.js": "self.probe=1;", "rules.json": [rule] },
  },
  async ({ context }) => {
    const page = await context.newPage();
    for (const c of cases) {
      seen.length = 0;
      await page.goto(`http://127.0.0.1:${port}${c}`);
      console.log(JSON.stringify({ visited: c, serverSaw: seen.map((s) => s.url), addressBar: page.url().replace(`http://127.0.0.1:${port}`, "") }));
    }
  },
);
server.close();
