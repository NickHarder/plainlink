/**
 * The store packages: builds twice and refuses to go on unless both builds are byte-identical
 * (Firefox Add-ons rebuilds from the source, docs/ARCHITECTURE.md, DV-10), then writes into
 * `artifacts/` the Chrome Web Store zip, the Firefox Add-ons zip, and the source archive of the
 * committed tree with the lock file and the one build command. Run with `npm run package`.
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

/** One SHA-256 over every built file of both builds, by path, so two builds can be compared. */
async function hashOfBuilds(): Promise<string> {
  const buildsHash = createHash("sha256");
  for (const builtDirectory of ["dist", "dist-firefox"]) {
    const fileNames = (await readdir(path.join(repositoryRoot, builtDirectory))).toSorted();
    for (const fileName of fileNames) {
      buildsHash.update(`${builtDirectory}/${fileName}\n`);
      buildsHash.update(await readFile(path.join(repositoryRoot, builtDirectory, fileName)));
    }
  }
  return buildsHash.digest("hex");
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
const firstBuildHash = await hashOfBuilds();
runFromRoot("node", ["scripts/build.ts"]);
const secondBuildHash = await hashOfBuilds();
if (firstBuildHash !== secondBuildHash) {
  throw new BuildConfigurationError(
    "Two builds of the same tree differ; find what the build reads besides the source (a date, a path) before packaging.",
  );
}
const extensionVersion = await readPackageVersion();
await mkdir(artifactsDirectory, { recursive: true });
for (const [builtDirectory, storeName] of [
  ["dist", "chrome"],
  ["dist-firefox", "firefox"],
] as const) {
  runFromRoot("npx", [
    "web-ext",
    "build",
    "--no-config-discovery",
    "--source-dir",
    builtDirectory,
    "--artifacts-dir",
    "artifacts",
    "--filename",
    `link-cleaner-${storeName}-${extensionVersion}.zip`,
    "--overwrite-dest",
  ]);
}
runFromRoot("git", [
  "archive",
  "--format=zip",
  "--output",
  `artifacts/link-cleaner-source-${extensionVersion}.zip`,
  "HEAD",
]);
console.log(
  `package: artifacts/ holds the Chrome, Firefox and source zips of ${extensionVersion}; builds reproducible (${firstBuildHash.slice(0, 12)})`,
);
