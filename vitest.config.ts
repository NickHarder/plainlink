/** Vitest runs the unit and corpus tests; the browser specs under tests/e2e/ belong to Playwright. */
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    exclude: ["tests/e2e/**", "node_modules/**"],
    globalSetup: ["tests/build-once.ts"],
  },
});
