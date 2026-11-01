// The audit probes' harness (docs/audit/): loads an MV3 extension written to a temp dir into headless Chromium,
// Run from the repository root: TMPDIR=/tmp/lcp node docs/audit/probes/<probe>.mjs (a short TMPDIR:
// Chromium refuses a profile whose socket path is too long). Needs Playwright 1.63 and its Chromium.
// serves a local HTTP server that records every request path, and runs a scenario.
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
// Playwright is not a dependency of the project: point PLAYWRIGHT_DIR at an install of it.
const require = createRequire(`${process.env.PLAYWRIGHT_DIR ?? "/opt/node-tools/node_modules"}/`);
const { chromium } = require("playwright");

export async function startServer() {
  const seen = [];
  const server = http.createServer((req, res) => {
    seen.push({ host: req.headers.host, url: req.url });
    if (req.url.startsWith("/page")) {
      res.setHeader("content-type", "text/html");
      res.end(decodeURIComponent(new URL(req.url, "http://x").searchParams.get("html") ?? ""));
      return;
    }
    res.setHeader("content-type", "text/html");
    res.end("<title>ok</title>ok");
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return { server, seen, port: server.address().port };
}

export async function withExtension({ manifest, files = {} }, scenario) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ext-"));
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest));
  for (const [name, body] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), typeof body === "string" ? body : JSON.stringify(body));
  }
  const userDir = fs.mkdtempSync(path.join(os.tmpdir(), "profile-"));
  const context = await chromium.launchPersistentContext(userDir, {
    headless: true,
    channel: "chromium",
    args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`],
  });
  let [worker] = context.serviceWorkers();
  for (let i = 0; !worker && manifest.background && i < 100; i++) { await new Promise((r) => setTimeout(r, 100)); [worker] = context.serviceWorkers(); }
  if (!worker && manifest.background) { const p = await context.newPage(); await p.goto("chrome://extensions"); await p.waitForTimeout(1000); [worker] = context.serviceWorkers(); console.log("pages", context.pages().length); }
  try {
    return await scenario({ context, worker });
  } finally {
    await context.close();
  }
}

export const baseManifest = (extra = {}) => ({
  manifest_version: 3,
  name: "probe",
  version: "0.0.1",
  background: { service_worker: "sw.js" },
  ...extra,
});
