/**
 * The browser fixture for the e2e specs: the built extension in `dist/`, loaded into Playwright's
 * Chromium, and a local HTTP server that records the path of every request it receives. Nothing
 * here touches the network beyond 127.0.0.1.
 */
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

import { type BrowserContext, test as base, chromium, type Worker } from "@playwright/test";

import { globalRedirectRuleId } from "../../src/core/dnr-rules.ts";

/** The built extension, as `npm run build` writes it. */
export const builtExtensionDirectory = path.resolve(import.meta.dirname, "../../dist");

/** A local server and the request paths it has received, in arrival order. */
export interface RecordingServer {
  readonly origin: string;
  readonly receivedPaths: string[];
}

/** The fixtures each spec receives. */
export interface ExtensionFixtures {
  readonly extensionContext: BrowserContext;
  readonly backgroundWorker: Worker;
  readonly recordingServer: RecordingServer;
}

/** How long the background has to write its rules after install before a spec gives up. */
const ruleReadyTimeoutMilliseconds = 10_000;

/**
 * Wait until the background reports the global redirect rule among its dynamic rules: the ready
 * signal, without which a first navigation could race the rule's write.
 */
async function waitForGlobalRule(backgroundWorker: Worker): Promise<void> {
  const startedAtMilliseconds = Date.now();
  while (Date.now() - startedAtMilliseconds < ruleReadyTimeoutMilliseconds) {
    const dynamicRuleIds = await backgroundWorker.evaluate(async () => {
      const dynamicRules = await chrome.declarativeNetRequest.getDynamicRules();
      return dynamicRules.map((dynamicRule) => dynamicRule.id);
    });
    if (dynamicRuleIds.includes(globalRedirectRuleId)) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(
    `The background wrote no global rule within ${ruleReadyTimeoutMilliseconds} ms; read its console in the service worker.`,
  );
}

/** Playwright's `test`, with the extension, its background worker and a recording server. */
export const test = base.extend<ExtensionFixtures>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright's fixture signature requires the first argument to be a destructuring pattern.
  recordingServer: async ({}, use) => {
    const receivedPaths: string[] = [];
    const server = http.createServer((request, response) => {
      receivedPaths.push(request.url ?? "");
      response.setHeader("content-type", "text/html");
      response.end("<title>ok</title>ok");
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const serverAddress = server.address() as AddressInfo;
    await use({ origin: `http://127.0.0.1:${serverAddress.port}`, receivedPaths });
    await new Promise<void>((resolve) => server.close(() => resolve()));
  },
  // biome-ignore lint/correctness/noEmptyPattern: Playwright's fixture signature requires the first argument to be a destructuring pattern.
  extensionContext: async ({}, use) => {
    const launchedContext = await chromium.launchPersistentContext("", {
      channel: "chromium",
      headless: true,
      args: [
        `--disable-extensions-except=${builtExtensionDirectory}`,
        `--load-extension=${builtExtensionDirectory}`,
      ],
    });
    await use(launchedContext);
    await launchedContext.close();
  },
  backgroundWorker: async ({ extensionContext }, use) => {
    const [alreadyRunningWorker] = extensionContext.serviceWorkers();
    const startedWorker =
      alreadyRunningWorker ?? (await extensionContext.waitForEvent("serviceworker"));
    await waitForGlobalRule(startedWorker);
    await use(startedWorker);
  },
});

export { expect } from "@playwright/test";
