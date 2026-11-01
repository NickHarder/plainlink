/**
 * The executor of the two attested computations (docs/computations/): runs one test runner exactly
 * as its contract says, then writes a receipt naming the arguments that ran, the report the runner
 * wrote and that report's SHA-256. Run with `npm run measure -- browser` or `npm run measure -- unit`.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { MeasurementSetupError } from "../src/errors.ts";

/** What one runner's computation runs, and where its report lands. */
interface RunnerComputation {
  readonly argumentsRun: readonly string[];
  readonly reportFile: string;
}

/** The computations, word for word as their contracts under docs/computations/ write them. */
const runnerComputations: Readonly<Record<string, RunnerComputation>> = {
  browser: {
    argumentsRun: ["npx", "playwright", "test"],
    reportFile: "test-results/e2e-report.json",
  },
  unit: {
    argumentsRun: [
      "npx",
      "vitest",
      "run",
      "--reporter=json",
      "--outputFile=test-results/unit-report.json",
    ],
    reportFile: "test-results/unit-report.json",
  },
};

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const runnerName = process.argv[2] ?? "";
const runnerComputation = runnerComputations[runnerName];
if (runnerComputation === undefined) {
  throw new MeasurementSetupError(
    `Name a runner: npm run measure -- browser, or npm run measure -- unit.`,
  );
}
const [command, ...commandArguments] = runnerComputation.argumentsRun;
if (command === undefined) {
  throw new MeasurementSetupError(
    `The ${runnerName} computation names no command; fix runnerComputations.`,
  );
}
await mkdir(path.join(repositoryRoot, "test-results"), { recursive: true });
const runResult = spawnSync(command, commandArguments, { cwd: repositoryRoot, stdio: "inherit" });
const reportBytes = await readFile(path.join(repositoryRoot, runnerComputation.reportFile));
const reportSha256 = createHash("sha256").update(reportBytes).digest("hex");
const receipt = {
  arguments: runnerComputation.argumentsRun,
  report_file: runnerComputation.reportFile,
  report_sha256: reportSha256,
  exit_status: runResult.status,
};
const receiptFile = path.join(repositoryRoot, `test-results/receipt-${runnerName}.json`);
await writeFile(receiptFile, `${JSON.stringify(receipt, null, 2)}\n`);
console.log(`measure: ${runnerName} receipt in test-results/receipt-${runnerName}.json`);
