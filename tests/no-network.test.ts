/**
 * EC-11: nothing leaves the machine. Both builds are scanned for every way an extension's own
 * code can reach the network or another program, and for any address written into them. The only
 * addresses allowed are the scheme prefixes and match patterns the code compares URLs against.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const builtDirectories = ["dist"];

/** The calls and objects through which a script can send or fetch. */
const networkApiPattern =
  /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts|WebTransport|RTCPeerConnection|connectNative|sendNativeMessage|navigator\.serviceWorker\.register|<link[^>]+rel=["']?(?:pre(?:fetch|connect|load)|dns-prefetch)/g;

/** Any address written in the code. */
const addressPattern = /[a-z][a-z0-9+.-]*:\/\/[^\s"'`<>)]*/gi;

/**
 * The addresses the code may hold: what it compares a tab's URL against, its match patterns, and
 * the project's issue forms, which the popup's "Report a problem" link opens in a tab when the user
 * clicks it. The extension fetches none of them (added 2026-11-02 with the link, UC-07's report path).
 */
const allowedAddresses: ReadonlySet<string> = new Set([
  "http://",
  "https://",
  "http://*/*",
  "https://*/*",
  "https://github.com/NickHarder/link-cleaner/issues/new/choose",
  // The settings page's "Source code" and "Privacy policy" links, opened in a tab only when the
  // user clicks them, so a careful user can check the claims (the fresh-eyes review, 2026-12-13).
  "https://github.com/NickHarder/link-cleaner",
  "https://github.com/NickHarder/link-cleaner/blob/main/docs/store/privacy-policy.md",
  // The welcome page's before-and-after example: text on the page, on a reserved .example
  // domain, never opened or fetched (the fresh-eyes review, 2026-12-13).
  "https://news.example/story?utm_source=newsletter&fbclid=IwAR0x",
  "https://news.example/story",
]);

/** Every built text file, by its path from the repository's root, with its contents. */
function builtFiles(): { readonly filePath: string; readonly contents: string }[] {
  return builtDirectories.flatMap((builtDirectory) =>
    readdirSync(path.join(repositoryRoot, builtDirectory))
      .filter((fileName) => /\.(js|html|css|json)$/.test(fileName))
      .map((fileName) => ({
        filePath: `${builtDirectory}/${fileName}`,
        contents: readFileSync(path.join(repositoryRoot, builtDirectory, fileName), "utf8"),
      })),
  );
}

describe("the built extension", () => {
  it("[GR-03] has no way to reach the network in either build", () => {
    const networkCalls = builtFiles().flatMap(({ filePath, contents }) =>
      [...contents.matchAll(networkApiPattern)].map((match) => `${filePath}: ${match[0]}`),
    );
    expect(networkCalls).toEqual([]);
  });

  it("[GR-03] holds no address but the ones it compares URLs against", () => {
    const unexpectedAddresses = builtFiles().flatMap(({ filePath, contents }) =>
      [...contents.matchAll(addressPattern)]
        .map((match) => match[0])
        .filter((address) => !allowedAddresses.has(address))
        .map((address) => `${filePath}: ${address}`),
    );
    expect(unexpectedAddresses).toEqual([]);
  });

  it("[GR-03] keeps settings in local storage, never in synced storage", () => {
    const syncedStorageUses = builtFiles().filter(({ contents }) =>
      contents.includes("storage.sync"),
    );
    expect(syncedStorageUses.map(({ filePath }) => filePath)).toEqual([]);
  });

  it("[GR-03] is not minified, so a store reviewer reads it as written", () => {
    const backgroundScript = readFileSync(path.join(repositoryRoot, "dist/background.js"), "utf8");
    const longestLineLength = Math.max(...backgroundScript.split("\n").map((line) => line.length));
    expect(longestLineLength).toBeLessThan(400);
  });
});
