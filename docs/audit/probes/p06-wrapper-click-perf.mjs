// P06: can a DNR regexSubstitution rule unwrap /url?q=<encoded target>; is the address bar clean after
// a link click and inside an iframe; what a removeParams redirect costs a navigation.
import { createRequire } from "node:module";
import { withExtension, baseManifest, startServer } from "./harness.mjs";
// Playwright is not a dependency of the project: point PLAYWRIGHT_DIR at an install of it.
const require = createRequire(`${process.env.PLAYWRIGHT_DIR ?? "/opt/node-tools/node_modules"}/`);
const { chromium } = require("playwright");
const { server, seen, port } = await startServer();
const strip = { id: 1, priority: 1, action: { type: "redirect", redirect: { transform: { queryTransform: { removeParams: ["utm_source"] } } } }, condition: { resourceTypes: ["main_frame", "sub_frame"] } };
const unwrap = { id: 2, priority: 2, action: { type: "redirect", redirect: { regexSubstitution: "\\1" } }, condition: { regexFilter: "^http://127\\.0\\.0\\.1:\\d+/url\\?q=([^&]*)", resourceTypes: ["main_frame"] } };
const manifest = baseManifest({ permissions: ["declarativeNetRequestWithHostAccess"], host_permissions: ["<all_urls>"], declarative_net_request: { rule_resources: [{ id: "r", enabled: true, path: "rules.json" }] } });
const base = `http://127.0.0.1:${port}`;
const timeNavs = async (context, n) => {
  const page = await context.newPage();
  const times = [];
  for (let i = 0; i < n; i++) {
    const t0 = performance.now();
    await page.goto(`${base}/a?utm_source=x&id=${i}`);
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  return { median_ms: +times[Math.floor(n / 2)].toFixed(1), p95_ms: +times[Math.floor(n * 0.95)].toFixed(1), last: page.url().replace(base, "") };
};
await withExtension({ manifest, files: { "sw.js": "self.p=1;", "rules.json": [strip, unwrap] } }, async ({ context }) => {
  const page = await context.newPage();
  for (const target of [encodeURIComponent(`${base}/dest?id=1`), `${base}/dest?id=2`]) {
    seen.length = 0;
    const r = await page.goto(`${base}/url?q=${target}&sa=D`).then(() => "loaded", (e) => String(e.message).split("\n")[0]);
    console.log(JSON.stringify({ probe: "regexSubstitution unwrap", q: target, result: r, serverSaw: seen.map((s) => s.url), addressBar: page.url() }));
  }
  const html = encodeURIComponent(`<a id=l href="/b?utm_source=x&id=3">go</a><iframe src="/f?utm_source=x&id=4"></iframe>`);
  seen.length = 0;
  await page.goto(`${base}/page?html=${html}`);
  await page.waitForTimeout(500);
  const frameUrl = page.frames()[1]?.url().replace(base, "");
  await page.click("#l");
  await page.waitForURL(/\/b/);
  console.log(JSON.stringify({ probe: "link click and iframe", serverSaw: seen.map((s) => s.url).filter((u) => !u.startsWith("/page") && u !== "/favicon.ico"), iframeUrl: frameUrl, addressBarAfterClick: page.url().replace(base, "") }));
  console.log(JSON.stringify({ probe: "timing with extension, 200 navs", ...(await timeNavs(context, 200)) }));
});
const plain = await chromium.launch({ headless: true, channel: "chromium" });
console.log(JSON.stringify({ probe: "timing without extension, 200 navs", ...(await timeNavs(await plain.newContext(), 200)) }));
await plain.close();
server.close();
