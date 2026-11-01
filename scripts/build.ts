/**
 * The build: bundles the background with esbuild and writes the manifest into `dist/`. Run with
 * `npm run build`. It reads nothing from the network and writes no static ruleset: the background
 * writes the rules at install (ARCHITECTURE.md, AD-01).
 */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { build } from "esbuild";

import { buildChromeManifest } from "../src/manifest.ts";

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
const extensionVersion = await readPackageVersion();
const chromeManifest = buildChromeManifest(extensionVersion);
await writeFile(
  path.join(outputDirectory, "manifest.json"),
  `${JSON.stringify(chromeManifest, null, 2)}\n`,
);
console.log(`build: dist/ written for Link Cleaner ${extensionVersion}`);
