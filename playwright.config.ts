/**
 * Playwright runs the browser specs in tests/e2e/ against the built extension in dist/. A failed
 * spec's traces and error pages go to the system's temp folder, not the repository: they are
 * Markdown and screenshots the knowledge bundle's layout check would read as stray documents.
 * The JSON report, which the browser pass-rate computation reads, stays in test-results/.
 */
import os from "node:os";
import path from "node:path";

import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "**/*.spec.ts",
  outputDir: path.join(os.tmpdir(), "link-cleaner-playwright"),
  timeout: 30_000,
  workers: 1,
  reporter: [["list"], ["json", { outputFile: "test-results/e2e-report.json" }]],
});
