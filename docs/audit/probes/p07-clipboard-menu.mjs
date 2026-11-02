// P07: write a URL to the clipboard from the service worker through an offscreen document, by
// navigator.clipboard and by execCommand; read it back from a page; create a link context-menu item.
import { withExtension, baseManifest, startServer } from "./harness.mjs";
const { server, port } = await startServer();
const sw = `
self.copyVia = async (method, text) => {
  if (!(await chrome.offscreen.hasDocument())) {
    await chrome.offscreen.createDocument({ url: "offscreen.html", reasons: ["CLIPBOARD"], justification: "copy a clean link" });
  }
  return chrome.runtime.sendMessage({ method, text });
};
self.menu = () => new Promise((resolve) => chrome.contextMenus.create({ id: "copy-clean", title: "Copy clean link", contexts: ["link"] }, () => resolve(chrome.runtime.lastError?.message ?? "created")));
`;
const offscreenJs = `
chrome.runtime.onMessage.addListener((msg, _s, reply) => {
  if (msg.method === "api") { navigator.clipboard.writeText(msg.text).then(() => reply("api ok"), (e) => reply("api failed: " + e.message)); return true; }
  const ta = document.createElement("textarea"); ta.value = msg.text; document.body.append(ta); ta.select();
  reply("execCommand returned " + document.execCommand("copy")); ta.remove();
});`;
await withExtension(
  {
    manifest: baseManifest({ permissions: ["offscreen", "clipboardWrite", "contextMenus"] }),
    files: { "sw.js": sw, "offscreen.html": '<script src="offscreen.js"></script>', "offscreen.js": offscreenJs },
  },
  async ({ context, worker }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: `http://127.0.0.1:${port}` });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${port}/x`);
    const read = () => page.evaluate(() => navigator.clipboard.readText().catch((e) => "read failed: " + e.message));
    for (const method of ["api", "exec"]) {
      const text = `https://example.com/a?id=${method}`;
      const r = await worker.evaluate(([m, t]) => self.copyVia(m, t), [method, text]);
      console.log(JSON.stringify({ method, reply: r, clipboardNow: await read() }));
    }
    console.log(JSON.stringify({ contextMenu: await worker.evaluate(() => self.menu()) }));
  },
);
server.close();
