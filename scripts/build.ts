/**
 * The build: bundles the background, the content script, the offscreen document and the popup with
 * esbuild, copies their HTML and CSS, and writes the manifest into `dist/`. Run with
 * `npm run build`. It reads nothing from the network and writes no static ruleset: the background
 * writes the rules at install (ARCHITECTURE.md, AD-01).
 */
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { build } from "esbuild";

import { buildRedirectRules } from "../src/core/dnr-rules.ts";
import { buildChromeManifest } from "../src/manifest.ts";
import { trackingRuleData } from "../src/rules/data.ts";

/** Chrome's cap on dynamic redirect rules (docs/audit/performance.md, PERF-02). */
const dynamicRedirectRuleLimit = 5_000;

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const outputDirectory = path.join(repositoryRoot, "dist");

/** The version in package.json, which the manifest carries. */
async function readPackageVersion(): Promise<string> {
  const packageText = await readFile(path.join(repositoryRoot, "package.json"), "utf8");
  const packageData: unknown = JSON.parse(packageText);
  if (
    typeof packageData !== "object" ||
    packageData === null ||
    !("version" in packageData) ||
    typeof packageData.version !== "string"
  ) {
    throw new Error("package.json has no string `version`; add one before building.");
  }
  return packageData.version;
}

await rm(outputDirectory, { recursive: true, force: true });
await mkdir(outputDirectory, { recursive: true });
await build({
  entryPoints: [path.join(repositoryRoot, "src/background.ts")],
  outfile: path.join(outputDirectory, "background.js"),
  bundle: true,
  format: "esm",
  target: "chrome120",
  minify: false,
  logLevel: "warning",
});
for (const scriptEntry of ["content", "offscreen", "popup/popup"]) {
  await build({
    entryPoints: [path.join(repositoryRoot, `src/${scriptEntry}.ts`)],
    outfile: path.join(outputDirectory, `${path.basename(scriptEntry)}.js`),
    bundle: true,
    format: "iife",
    target: "chrome120",
    minify: false,
    logLevel: "warning",
  });
}
/** The pages' HTML and CSS, copied as they are: each source file and its name in dist/. */
const copiedPageFiles: readonly (readonly [string, string])[] = [
  ["src/offscreen.html", "offscreen.html"],
  ["src/popup/popup.html", "popup.html"],
  ["src/popup/popup.css", "popup.css"],
];
for (const [sourceFile, builtFile] of copiedPageFiles) {
  await copyFile(path.join(repositoryRoot, sourceFile), path.join(outputDirectory, builtFile));
}
const extensionVersion = await readPackageVersion();
const chromeManifest = buildChromeManifest(extensionVersion);
await writeFile(
  path.join(outputDirectory, "manifest.json"),
  `${JSON.stringify(chromeManifest, null, 2)}\n`,
);
const redirectRuleCount = buildRedirectRules(trackingRuleData).length;
if (redirectRuleCount >= dynamicRedirectRuleLimit) {
  throw new Error(
    `The rule data builds ${redirectRuleCount} redirect rules, at or over Chrome's ${dynamicRedirectRuleLimit}; merge host rules before adding more.`,
  );
}
console.log(
  `build: dist/ written for Link Cleaner ${extensionVersion}; ${redirectRuleCount} redirect rules of Chrome's ${dynamicRedirectRuleLimit}`,
);
