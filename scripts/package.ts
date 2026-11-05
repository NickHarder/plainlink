/**
 * The store package: builds twice and refuses to go on unless both builds are byte-identical
 * (anyone can rebuild the published zip from the tagged source, docs/ARCHITECTURE.md, DV-10), then
 * writes the Chrome Web Store zip into `artifacts/`. Run with `npm run package`.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { BuildConfigurationError } from "../src/errors.ts";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const artifactsDirectory = path.join(repositoryRoot, "artifacts");

/** Run a command from the repository's root, showing its output. */
function runFromRoot(command: string, commandArguments: readonly string[]): void {
  execFileSync(command, commandArguments, { cwd: repositoryRoot, stdio: "inherit" });
}

/**
 * One SHA-256 over every built file in `dist/` and its subfolders (`icons/`, `_locales/`), by
 * path, so two builds can be compared.
 */
async function hashOfBuild(): Promise<string> {
  const buildHash = createHash("sha256");
  const builtDirectory = path.join(repositoryRoot, "dist");
  const builtEntries = await readdir(builtDirectory, { recursive: true, withFileTypes: true });
  const builtFilePaths = builtEntries
    .filter((builtEntry) => builtEntry.isFile())
    .map((builtEntry) =>
      path.relative(builtDirectory, path.join(builtEntry.parentPath, builtEntry.name)),
    )
    .toSorted();
  for (const builtFilePath of builtFilePaths) {
    buildHash.update(`dist/${builtFilePath}\n`);
    buildHash.update(await readFile(path.join(builtDirectory, builtFilePath)));
  }
  return buildHash.digest("hex");
}

/** The version in package.json, which names the packages. */
async function readPackageVersion(): Promise<string> {
  const packageData: unknown = JSON.parse(
    await readFile(path.join(repositoryRoot, "package.json"), "utf8"),
  );
  if (
    typeof packageData !== "object" ||
    packageData === null ||
    !("version" in packageData) ||
    typeof packageData.version !== "string"
  ) {
    throw new BuildConfigurationError("package.json has no string `version`; add one first.");
  }
  return packageData.version;
}

runFromRoot("node", ["scripts/build.ts"]);
const firstBuildHash = await hashOfBuild();
runFromRoot("node", ["scripts/build.ts"]);
const secondBuildHash = await hashOfBuild();
if (firstBuildHash !== secondBuildHash) {
  throw new BuildConfigurationError(
    "Two builds of the same tree differ; find what the build reads besides the source (a date, a path) before packaging.",
  );
}
const extensionVersion = await readPackageVersion();
await mkdir(artifactsDirectory, { recursive: true });
runFromRoot("npx", [
  "web-ext",
  "build",
  "--no-config-discovery",
  "--source-dir",
  "dist",
  "--artifacts-dir",
  "artifacts",
  "--filename",
  `plainlink-chrome-${extensionVersion}.zip`,
  "--overwrite-dest",
]);
console.log(
  `package: artifacts/ holds the Chrome zip of ${extensionVersion}; builds reproducible (${firstBuildHash.slice(0, 12)})`,
);
