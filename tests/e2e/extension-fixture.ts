/**
 * The browser fixture for the e2e specs: the built extension in `dist/`, loaded into Playwright's
 * Chromium, and a local HTTPS server that records every request it receives. Chromium resolves
 * every host name to that server (`--host-resolver-rules`), with a throwaway self-signed
 * certificate made per run, so real names like www.youtube.com reach it and nothing reaches the
 * network beyond 127.0.0.1.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import https from "node:https";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";

import { type BrowserContext, test as base, chromium, type Worker } from "@playwright/test";

import { globalRedirectRuleId } from "../../src/core/dnr-rules.ts";
import { TestSetupError } from "../../src/errors.ts";

/** The built extension, as `npm run build` writes it. */
export const builtExtensionDirectory = path.resolve(import.meta.dirname, "../../dist");

/** One request the local server received: the Host header and the raw path with its query. */
export interface ReceivedRequest {
  readonly host: string;
  readonly pathWithQuery: string;
  readonly method: string;
  readonly referer: string;
  /** The request's body, empty until it has arrived. */
  readonly body: string;
}

/** The local server, its port and the requests it has received, in arrival order. */
export interface RecordingServer {
  readonly port: number;
  readonly receivedRequests: ReceivedRequest[];
}

/**
 * The fixtures each spec receives, shared by every test of one worker: one browser, one server,
 * so a corpus can be one test per URL and still run in seconds.
 */
export interface ExtensionFixtures {
  readonly extensionContext: BrowserContext;
  readonly backgroundWorker: Worker;
  readonly recordingServer: RecordingServer;
}

/** How long the background has to write its rules after install before a spec gives up. */
const ruleReadyTimeoutMilliseconds = 10_000;

/**
 * A page that holds an `<a>` or an `<iframe>`, served for `/__fixture/...` paths. The leaky link's
 * page asks for the full address as referrer (`unsafe-url`) and puts a `ping` on its link.
 */
function fixturePageFor(pathWithQuery: string): string | undefined {
  const fixtureUrl = new URL(pathWithQuery, "https://fixture.invalid");
  const target = fixtureUrl.searchParams.get("target") ?? "";
  const escapedTarget = target.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
  if (fixtureUrl.pathname === "/__fixture/link") {
    return `<title>link</title><a id="tracked-link" href="${escapedTarget}">tracked link</a>`;
  }
  if (fixtureUrl.pathname === "/__fixture/leaky-link") {
    return `<title>leaky</title><meta name="referrer" content="unsafe-url"><a id="tracked-link" ping="/__ping" href="${escapedTarget}">tracked link</a>`;
  }
  if (fixtureUrl.pathname === "/__fixture/frame") {
    return `<title>frame</title><iframe id="tracked-frame" src="${escapedTarget}"></iframe>`;
  }
  return undefined;
}

/** Make a throwaway self-signed certificate for the run; Chromium is told to accept it. */
function makeThrowawayCertificate(): { key: Buffer; cert: Buffer } {
  const certificateDirectory = mkdtempSync(path.join(os.tmpdir(), "lc-cert-"));
  const keyFile = path.join(certificateDirectory, "key.pem");
  const certificateFile = path.join(certificateDirectory, "cert.pem");
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-subj",
      "/CN=plainlink-test",
      "-days",
      "1",
      "-keyout",
      keyFile,
      "-out",
      certificateFile,
    ],
    { stdio: "ignore" },
  );
  const certificatePair = { key: readFileSync(keyFile), cert: readFileSync(certificateFile) };
  rmSync(certificateDirectory, { recursive: true, force: true });
  return certificatePair;
}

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
  throw new TestSetupError(
    `The background wrote no global rule within ${ruleReadyTimeoutMilliseconds} ms; read its console in the service worker.`,
  );
}

/** Playwright's `test`, with the extension, its background worker and a recording server. */
export const test = base.extend<Record<never, never>, ExtensionFixtures>({
  recordingServer: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright's fixture signature requires the first argument to be a destructuring pattern.
    async ({}, use) => {
      const receivedRequests: ReceivedRequest[] = [];
      const server = https.createServer(makeThrowawayCertificate(), (request, response) => {
        const pathWithQuery = request.url ?? "";
        const bodyChunks: Buffer[] = [];
        request.on("data", (bodyChunk: Buffer) => bodyChunks.push(bodyChunk));
        receivedRequests.push({
          host: request.headers.host ?? "",
          pathWithQuery,
          method: request.method ?? "",
          referer: request.headers.referer ?? "",
          get body() {
            return Buffer.concat(bodyChunks).toString("utf8");
          },
        });
        response.setHeader("content-type", "text/html");
        // One made-up site that will not load without its tracker, as a few real ones do not.
        if (request.headers.host === "loop.example" && !pathWithQuery.includes("utm_source")) {
          response.writeHead(302, { location: `${pathWithQuery}?utm_source=loop` });
          response.end();
          return;
        }
        // The same, by a script: the browser never gives up on this one by itself.
        if (
          request.headers.host === "script-loop.example" &&
          !pathWithQuery.includes("utm_source")
        ) {
          response.end('<script>location.replace("?utm_source=loop")</script>');
          return;
        }
        // The same, at a new path each time, so no address comes back twice.
        if (request.headers.host === "maze.example" && !pathWithQuery.includes("utm_source")) {
          response.writeHead(302, { location: `${pathWithQuery}x?utm_source=loop` });
          response.end();
          return;
        }
        // A newsletter's or an ad's click counter: it redirects to the page, with its trackers on.
        const clickUrl = new URL(pathWithQuery, "https://fixture.invalid");
        if (clickUrl.pathname === "/__fixture/click") {
          response.writeHead(302, { location: clickUrl.searchParams.get("target") ?? "/" });
          response.end();
          return;
        }
        // A fixture page may ask for a referrer policy in its header, as a real server does.
        const headerPolicy = new URL(pathWithQuery, "https://fixture.invalid").searchParams.get(
          "header-policy",
        );
        if (headerPolicy !== null) {
          response.setHeader("referrer-policy", headerPolicy);
        }
        response.end(fixturePageFor(pathWithQuery) ?? "<title>ok</title>ok");
      });
      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      const serverAddress = server.address() as AddressInfo;
      await use({ port: serverAddress.port, receivedRequests });
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
    { scope: "worker" },
  ],
  extensionContext: [
    async ({ recordingServer }, use) => {
      const launchedContext = await chromium.launchPersistentContext("", {
        channel: "chromium",
        headless: true,
        ignoreHTTPSErrors: true,
        args: [
          `--disable-extensions-except=${builtExtensionDirectory}`,
          `--load-extension=${builtExtensionDirectory}`,
          `--host-resolver-rules=MAP * 127.0.0.1:${recordingServer.port}`,
          // A proxy from the environment would be mapped to the local server too; never use one.
          "--no-proxy-server",
        ],
      });
      await use(launchedContext);
      await launchedContext.close();
    },
    { scope: "worker" },
  ],
  backgroundWorker: [
    async ({ extensionContext }, use) => {
      const [alreadyRunningWorker] = extensionContext.serviceWorkers();
      const startedWorker =
        alreadyRunningWorker ?? (await extensionContext.waitForEvent("serviceworker"));
      await waitForGlobalRule(startedWorker);
      await use(startedWorker);
    },
    { scope: "worker" },
  ],
});

/**
 * What the server received for one URL's host and path, in order: the proof of what left the
 * browser for it.
 *
 * @param recordingServer - The fixture's server.
 * @param url - The URL whose host and path to look for.
 * @returns Each received path with its query, for that host and path.
 */
export function receivedFor(recordingServer: RecordingServer, url: string): string[] {
  const parsedUrl = new URL(url);
  return recordingServer.receivedRequests
    .filter(
      (receivedRequest) =>
        receivedRequest.host === parsedUrl.host &&
        receivedRequest.pathWithQuery.split("?")[0] === parsedUrl.pathname,
    )
    .map((receivedRequest) => receivedRequest.pathWithQuery);
}

/** The path and query of a URL, as a server's request line carries them. */
export function pathWithQueryOf(url: string): string {
  const parsedUrl = new URL(url);
  return parsedUrl.pathname + parsedUrl.search;
}

export { expect } from "@playwright/test";

/** The extension's id, read from its background worker's URL. */
export function extensionIdOf(backgroundWorker: Worker): string {
  return new URL(backgroundWorker.url()).host;
}

/**
 * The id of the tab showing a URL, asked of the background, so a spec can open the popup for it.
 *
 * @param backgroundWorker - The fixture's background worker.
 * @param pageUrl - The URL the tab shows.
 * @returns The tab's id.
 */
export async function tabIdShowing(backgroundWorker: Worker, pageUrl: string): Promise<number> {
  const tabId = await backgroundWorker.evaluate(async (urlToFind) => {
    const matchingTabs = await chrome.tabs.query({ url: urlToFind });
    return matchingTabs[0]?.id;
  }, pageUrl);
  if (tabId === undefined) {
    throw new TestSetupError(`No tab shows ${pageUrl}; open it before asking for its tab.`);
  }
  return tabId;
}

/**
 * Wait until the background's dynamic ruleset holds the site-off allow rule for a host, or no
 * longer holds it: the ready signal after a switch in the popup.
 */
export async function waitForSiteOffRule(
  backgroundWorker: Worker,
  host: string,
  shouldBeOff: boolean,
): Promise<void> {
  const startedAtMilliseconds = Date.now();
  while (Date.now() - startedAtMilliseconds < ruleReadyTimeoutMilliseconds) {
    const isOffInTheRules = await backgroundWorker.evaluate(async (hostToFind) => {
      const dynamicRules = await chrome.declarativeNetRequest.getDynamicRules();
      return dynamicRules.some(
        (dynamicRule) =>
          dynamicRule.action.type === "allow" &&
          (dynamicRule.condition.requestDomains ?? []).includes(hostToFind),
      );
    }, host);
    if (isOffInTheRules === shouldBeOff) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new TestSetupError(
    `The site-off rule for ${host} did not become ${String(shouldBeOff)} in time.`,
  );
}
