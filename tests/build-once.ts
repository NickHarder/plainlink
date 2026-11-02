/**
 * Vitest's global setup: builds `dist/` and `dist-firefox/` once, before any test file runs. Test
 * files that read the builds (tests/no-network.test.ts, tests/icons.test.ts) must not build
 * themselves: vitest runs files in parallel, and the build empties its folders first, so two
 * builds at once let one file read the other's half-written output.
 */
import { execFileSync } from "node:child_process";
import path from "node:path";

/** Build both browsers' extensions from the repository's root. */
export default function buildOnceBeforeTheTests(): void {
  const repositoryRoot = path.resolve(import.meta.dirname, "..");
  execFileSync("node", ["scripts/build.ts"], { cwd: repositoryRoot, stdio: "ignore" });
}
