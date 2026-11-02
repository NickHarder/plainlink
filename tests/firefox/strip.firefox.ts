/**
 * The Firefox run (docs/ARCHITECTURE.md, DV-15): loads `dist-firefox/`, packed by web-ext, into a
 * real Firefox through Selenium and geckodriver, resolves every host to a local HTTP server, and
 * checks that each tracked corpus URL on a test host reaches the server exactly as its clean URL,
 * and each must-not-touch URL byte for byte, and that a link to another site sends only the page's
 * origin as referrer on a page that asks for more. Hosts on Firefox's HTTPS-preload list (youtube.com
 * and the like) are left out: they cannot be served over plain HTTP. Runs in CI, where the runner
 * image carries Firefox and geckodriver: `npm run test:firefox`. Exits non-zero on any failure.
 */
import { execFileSync } from "node:child_process";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

import { By, until } from "selenium-webdriver";
import firefox from "selenium-webdriver/firefox.js";

import { cleanUrl, trackingNamesForUrl } from "../../src/core/clean-url.ts";
import { TestSetupError } from "../../src/errors.ts";
import { trackingRuleData } from "../../src/rules/data.ts";
import { mustNotTouchUrls, trackedCases } from "../corpus/cases.ts";

const repositoryRoot = path.resolve(import.meta.dirname, "../..");
const packedExtensionFile = path.join(repositoryRoot, "artifacts/link-cleaner-firefox-test.zip");

/** How long the event page has to write its rules after the add-on is installed. */
const ruleReadyTimeoutMilliseconds = 20_000;

/** A corpus URL on a test host, moved to plain HTTP on the local server's port. */
function onLocalServer(corpusUrl: string, port: number): string | undefined {
  const parsedUrl = new URL(corpusUrl);
  if (!parsedUrl.hostname.endsWith(".example")) {
    return undefined;
  }
  return `http://${parsedUrl.hostname}:${port}${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}`;
}

/** The path and query of a URL, as a request line carries them. */
function pathWithQueryOf(url: string): string {
  const parsedUrl = new URL(url);
  return parsedUrl.pathname + parsedUrl.search;
}

execFileSync("node", ["scripts/build.ts"], { cwd: repositoryRoot, stdio: "inherit" });
execFileSync(
  "npx",
  [
    "web-ext",
    "build",
    "--no-config-discovery",
    "--source-dir",
    "dist-firefox",
    "--artifacts-dir",
    "artifacts",
    "--filename",
    "link-cleaner-firefox-test.zip",
    "--overwrite-dest",
  ],
  { cwd: repositoryRoot, stdio: "inherit" },
);

/** The local server's port, known once it listens; the leaky page links to it. */
let serverPort = 0;
const receivedPaths: string[] = [];
const refererByPath = new Map<string, string>();
const server = http.createServer((request, response) => {
  const requestPath = request.url ?? "";
  receivedPaths.push(requestPath);
  refererByPath.set(requestPath, request.headers.referer ?? "");
  response.setHeader("content-type", "text/html");
  if (requestPath.startsWith("/leaky-page")) {
    // A page asking for its full address as referrer, with a link to another site.
    response.end(
      `<title>leaky</title><meta name="referrer" content="unsafe-url"><a id="out" href="http://destination.example:${serverPort}/landing">out</a>`,
    );
    return;
  }
  response.end("<title>ok</title>ok");
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
serverPort = (server.address() as AddressInfo).port;

const firefoxOptions = new firefox.Options()
  .addArguments("-headless")
  .setPreference("network.dns.forceResolve", "127.0.0.1")
  .setPreference("network.proxy.type", 0)
  .setPreference("dom.security.https_first", false)
  .setPreference("extensions.originControls.grantByDefault", true);
const driver = firefox.Driver.createSession(firefoxOptions);

/** Open a URL and return what the server received for it. */
async function receivedFor(url: string): Promise<string[]> {
  receivedPaths.length = 0;
  await driver.get(url);
  const requestedPath = new URL(url).pathname;
  return receivedPaths.filter((receivedPath) => receivedPath.split("?")[0] === requestedPath);
}

const failures: string[] = [];
try {
  await driver.installAddon(packedExtensionFile, true);
  const firstTracked = trackedCases[0];
  const firstTrackedUrl = firstTracked && onLocalServer(firstTracked.trackedUrl, serverPort);
  if (firstTracked === undefined || firstTrackedUrl === undefined) {
    throw new TestSetupError("The corpus's first tracked case must be on a .example host.");
  }
  const startedAtMilliseconds = Date.now();
  let isCleaningActive = false;
  while (!isCleaningActive && Date.now() - startedAtMilliseconds < ruleReadyTimeoutMilliseconds) {
    const firstReceived = await receivedFor(firstTrackedUrl);
    isCleaningActive = firstReceived.includes(pathWithQueryOf(firstTracked.expectedCleanUrl));
    if (!isCleaningActive) {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  if (!isCleaningActive) {
    throw new TestSetupError(
      `Firefox never cleaned ${firstTrackedUrl} within ${ruleReadyTimeoutMilliseconds} ms: the rules were not written, or the add-on has no host access.`,
    );
  }
  let checkedCount = 0;
  for (const trackedCase of trackedCases) {
    const localUrl = onLocalServer(trackedCase.trackedUrl, serverPort);
    if (localUrl === undefined) {
      continue;
    }
    // The corpus holds Chrome's result; Firefox leaves a bare name bare, which the core copies.
    const firefoxCleanUrl = cleanUrl(
      trackedCase.trackedUrl,
      trackingNamesForUrl(trackedCase.trackedUrl, trackingRuleData),
      { rewritesBareNames: false },
    ).url;
    const expectedPath = pathWithQueryOf(firefoxCleanUrl);
    const received = await receivedFor(localUrl);
    checkedCount += 1;
    if (received.join(" ") !== expectedPath) {
      failures.push(
        `[NS-01] ${trackedCase.trackedUrl}: server saw ${JSON.stringify(received)}, expected ${expectedPath}`,
      );
    }
  }
  for (const untouchedUrl of mustNotTouchUrls) {
    const localUrl = onLocalServer(untouchedUrl, serverPort);
    if (localUrl === undefined) {
      continue;
    }
    const received = await receivedFor(localUrl);
    checkedCount += 1;
    if (received.join(" ") !== pathWithQueryOf(localUrl)) {
      failures.push(`[GR-01] ${untouchedUrl}: server saw ${JSON.stringify(received)}`);
    }
  }
  const leakyPageUrl = `http://source.example:${serverPort}/leaky-page?secret=account-42`;
  await driver.get(leakyPageUrl);
  await driver.findElement(By.id("out")).click();
  await driver.wait(until.urlContains("destination.example"), 5_000);
  const landingReferer = refererByPath.get("/landing") ?? "";
  checkedCount += 1;
  if (landingReferer !== `http://source.example:${serverPort}/`) {
    failures.push(`[GR-01] the referrer to another site was ${JSON.stringify(landingReferer)}`);
  }
  console.log(`firefox: ${checkedCount - failures.length} of ${checkedCount} checks as expected`);
} finally {
  await driver.quit();
  server.close();
}
if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
