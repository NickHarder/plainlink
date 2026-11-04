/**
 * The build: bundles the background, the content script, the popup and, for Chrome, the offscreen
 * document and the welcome page with esbuild, copies their HTML and CSS and the icons, writes the
 * translations into `_locales/`, and writes each browser's manifest: `dist/`
 * for Chrome, `dist-firefox/` for Firefox. Run with `npm run build`. It reads nothing from the
 * network and writes no static ruleset: the background writes the rules at install
 * (ARCHITECTURE.md, AD-01). The output is not minified, so both stores' reviewers read it as written.
 */
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { build } from "esbuild";

import { buildRedirectRules } from "../src/core/dnr-rules.ts";
import { BuildConfigurationError } from "../src/errors.ts";
import { localeFilesFor } from "../src/i18n/locale-files.ts";
import { buildChromeManifest, buildFirefoxManifest, iconSizesInPixels } from "../src/manifest.ts";
import { trackingRuleData } from "../src/rules/data.ts";

/** Chrome's cap on dynamic redirect rules (docs/audit/performance.md, PERF-02). */
const dynamicRedirectRuleLimit = 5_000;

const repositoryRoot = path.resolve(import.meta.dirname, "..");

/** What differs between the two browsers' builds. */
interface BrowserTarget {
  readonly outputDirectoryName: string;
  readonly esbuildTarget: string;
  readonly hasOffscreenDocument: boolean;
  readonly manifestFor: (extensionVersion: string) => object;
  /** The browser the core is told it runs in (`LINK_CLEANER_BROWSER`, src/core/clean-url.ts). */
  readonly browserName: "chrome" | "firefox";
}

/** The two builds. */
const browserTargets: readonly BrowserTarget[] = [
  {
    outputDirectoryName: "dist",
    esbuildTarget: "chrome120",
    hasOffscreenDocument: true,
    manifestFor: buildChromeManifest,
    browserName: "chrome",
  },
  {
    outputDirectoryName: "dist-firefox",
    esbuildTarget: "firefox140",
    hasOffscreenDocument: false,
    manifestFor: buildFirefoxManifest,
    browserName: "firefox",
  },
];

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
    throw new BuildConfigurationError(
      "package.json has no string `version`; add one before building.",
    );
  }
  return packageData.version;
}

/** Bundle one script entry of `src/` into an output directory. */
async function bundleScript(
  scriptEntry: string,
  outputDirectory: string,
  format: "esm" | "iife",
  browserTarget: BrowserTarget,
): Promise<void> {
  await build({
    entryPoints: [path.join(repositoryRoot, `src/${scriptEntry}.ts`)],
    outfile: path.join(outputDirectory, `${path.basename(scriptEntry)}.js`),
    bundle: true,
    format,
    target: browserTarget.esbuildTarget,
    define: { LINK_CLEANER_BROWSER: JSON.stringify(browserTarget.browserName) },
    minify: false,
    logLevel: "warning",
  });
}

/** Write one browser's build. */
async function buildBrowserTarget(
  browserTarget: BrowserTarget,
  extensionVersion: string,
): Promise<void> {
  const outputDirectory = path.join(repositoryRoot, browserTarget.outputDirectoryName);
  await rm(outputDirectory, { recursive: true, force: true });
  await mkdir(outputDirectory, { recursive: true });
  await bundleScript("background", outputDirectory, "esm", browserTarget);
  const pageScripts = browserTarget.hasOffscreenDocument
    ? ["content", "popup/popup", "welcome/welcome", "offscreen"]
    : ["content", "popup/popup", "welcome/welcome"];
  for (const pageScript of pageScripts) {
    await bundleScript(pageScript, outputDirectory, "iife", browserTarget);
  }
  const copiedPageFiles: readonly (readonly [string, string])[] = [
    ["src/popup/popup.html", "popup.html"],
    ["src/popup/popup.css", "popup.css"],
    ["src/welcome/welcome.html", "welcome.html"],
    ...(browserTarget.hasOffscreenDocument
      ? [["src/offscreen.html", "offscreen.html"] as const]
      : []),
  ];
  for (const [sourceFile, builtFile] of copiedPageFiles) {
    await copyFile(path.join(repositoryRoot, sourceFile), path.join(outputDirectory, builtFile));
  }
  await mkdir(path.join(outputDirectory, "icons"), { recursive: true });
  for (const sizeInPixels of iconSizesInPixels) {
    const iconFileName = `icon-${sizeInPixels}.png`;
    await copyFile(
      path.join(repositoryRoot, "src/icons", iconFileName),
      path.join(outputDirectory, "icons", iconFileName),
    );
  }
  for (const [language, localeFile] of Object.entries(localeFilesFor("en"))) {
    const localeDirectory = path.join(outputDirectory, "_locales", language);
    await mkdir(localeDirectory, { recursive: true });
    await writeFile(
      path.join(localeDirectory, "messages.json"),
      `${JSON.stringify(localeFile, null, 2)}\n`,
    );
  }
  const manifest = browserTarget.manifestFor(extensionVersion);
  await writeFile(
    path.join(outputDirectory, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
}

const extensionVersion = await readPackageVersion();
const redirectRuleCount = buildRedirectRules(trackingRuleData).length;
if (redirectRuleCount >= dynamicRedirectRuleLimit) {
  throw new BuildConfigurationError(
    `The rule data builds ${redirectRuleCount} redirect rules, at or over Chrome's ${dynamicRedirectRuleLimit}; merge host rules before adding more.`,
  );
}
for (const browserTarget of browserTargets) {
  await buildBrowserTarget(browserTarget, extensionVersion);
}
console.log(
  `build: dist/ and dist-firefox/ written for Link Cleaner ${extensionVersion}; ${redirectRuleCount} redirect rules of Chrome's ${dynamicRedirectRuleLimit}`,
);
