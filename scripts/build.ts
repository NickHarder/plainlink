/**
 * The build: bundles the background, the content scripts, the popup, the offscreen document and
 * the welcome page with esbuild, copies their HTML and CSS and the icons, writes the translations
 * into `_locales/`, and writes the Chrome manifest, all into `dist/`. Run with `npm run build`.
 * Other browsers' builds live on the branch `browsers/firefox-edge` until after the Chrome release. It reads nothing from the
 * network and writes no static ruleset: the background writes the rules at install
 * (ARCHITECTURE.md, AD-01). The output is not minified, so the store's reviewers read it as written.
 */
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { build } from "esbuild";

import { buildRedirectRules } from "../src/core/dnr-rules.ts";
import { BuildConfigurationError } from "../src/errors.ts";
import { localeFilesFor } from "../src/i18n/locale-files.ts";
import { buildChromeManifest, iconSizesInPixels, minimumChromeVersion } from "../src/manifest.ts";
import { trackingRuleData } from "../src/rules/data.ts";

/** Chrome's cap on dynamic redirect rules (docs/audit/performance.md, PERF-02). */
const dynamicRedirectRuleLimit = 5_000;

const repositoryRoot = path.resolve(import.meta.dirname, "..");

/** The directory the build writes, relative to the repository root. */
const outputDirectoryName = "dist";

/** The oldest Chrome the bundles are compiled for. */
const esbuildTarget = `chrome${minimumChromeVersion}`;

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
): Promise<void> {
  await build({
    entryPoints: [path.join(repositoryRoot, `src/${scriptEntry}.ts`)],
    outfile: path.join(outputDirectory, `${path.basename(scriptEntry)}.js`),
    bundle: true,
    format,
    target: esbuildTarget,
    define: { LINK_CLEANER_BROWSER: JSON.stringify("chrome") },
    minify: false,
    logLevel: "warning",
  });
}

/** Write the Chrome build into `dist/`. */
async function buildChromeExtension(extensionVersion: string): Promise<void> {
  const outputDirectory = path.join(repositoryRoot, outputDirectoryName);
  await rm(outputDirectory, { recursive: true, force: true });
  await mkdir(outputDirectory, { recursive: true });
  await bundleScript("background", outputDirectory, "esm");
  const pageScripts = ["content", "scanner-guard", "popup/popup", "welcome/welcome", "offscreen"];
  for (const pageScript of pageScripts) {
    await bundleScript(pageScript, outputDirectory, "iife");
  }
  const copiedPageFiles: readonly (readonly [string, string])[] = [
    ["src/popup/popup.html", "popup.html"],
    ["src/popup/popup.css", "popup.css"],
    ["src/welcome/welcome.html", "welcome.html"],
    ["src/offscreen.html", "offscreen.html"],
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
  const manifest = buildChromeManifest(extensionVersion);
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
await buildChromeExtension(extensionVersion);
console.log(
  `build: dist/ written for Plainlink ${extensionVersion}; ${redirectRuleCount} redirect rules of Chrome's ${dynamicRedirectRuleLimit}`,
);
